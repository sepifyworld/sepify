import { FACTS, RULES } from './_facts.js';
import { getOffer, OFFER_FACTS } from './_offer.js';

// Best-effort limit per visitor (per server instance): 20 messages per 10 minutes.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 10 * 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 20;
}

// Saves each question and answer to Sepify's database (Supabase table website_chat_logs)
// so the team can see what visitors ask. No IP, name or email is saved.
// The key below is Supabase's public "publishable" key: it can only call log_website_chat(),
// which can add a row but never read the table.
const LOG_URL = (process.env.SEPIFY_SUPABASE_URL || 'https://tovqbrnqvvzbdvyfobrr.supabase.co').trim();
const LOG_KEY = (process.env.SEPIFY_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_M7LcPp_B5viWLWytlbQM_A_MXLLG9nV').trim();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function logChat(body, question, answer) {
  if (process.env.CHAT_LOGGING === 'off') return;
  try {
    const cid = typeof body.cid === 'string' && UUID.test(body.cid) ? body.cid : null;
    const page = typeof body.page === 'string' ? body.page.slice(0, 120) : null;
    await fetch(`${LOG_URL}/rest/v1/rpc/log_website_chat`, {
      method: 'POST',
      headers: { apikey: LOG_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ p_conversation: cid, p_page: page, p_question: question.slice(0, 600), p_answer: answer.slice(0, 4000) }),
      signal: AbortSignal.timeout(2000),
    });
  } catch (e) {
    console.error('chat log error', e.message);
  }
}

function clean(messages) {
  if (!Array.isArray(messages)) return null;
  const out = messages
    .slice(-12)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }));
  while (out.length && out[0].role !== 'user') out.shift();
  if (!out.length || out[out.length - 1].role !== 'user') return null;
  return out;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) return res.status(429).json({ error: "You've sent a lot of messages. Please try again in a few minutes." });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const messages = clean(body.messages);
  if (!messages) return res.status(400).json({ error: 'No message to answer.' });

  const offer = await getOffer();
  const email = (process.env.CONTACT_EMAIL || 'support@sepify.com').trim();
  const system = [
    RULES,
    'FACT SHEET:',
    FACTS,
    offer.active ? OFFER_FACTS : 'There is no founding offer or discount available right now.',
    email ? `CONTACT: the Sepify team can be reached at ${email} or through the contact page at sepify.com/contact.` : 'CONTACT: visitors can reach the Sepify team through the contact section on sepify.com.',
  ].join('\n');

  try {
    let reply = '';
    if (process.env.ANTHROPIC_API_KEY) {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': process.env.ANTHROPIC_API_KEY.trim(),
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
          max_tokens: 300,
          system,
          messages,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(`${r.status} ${j?.error?.type || ''} ${j?.error?.message || 'AI error'}`);
      reply = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
    } else if (process.env.OPENAI_API_KEY) {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          max_tokens: 300,
          temperature: 0.3,
          messages: [{ role: 'system', content: system }, ...messages],
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error?.message || 'AI error');
      reply = (j.choices?.[0]?.message?.content || '').trim();
    } else {
      return res.status(503).json({ error: 'Chat is not set up yet.' });
    }
    reply = reply || "I can only speak to Sepify Shift: PIN and face check punch-in on any tablet, a live view of who's working from your phone, and payroll-ready hours, free for up to 5 employees. How do you track your team's hours today?";
    await logChat(body, messages[messages.length - 1].content, reply);
    res.status(200).json({ reply });
  } catch (e) {
    console.error('chat error', e.message);
    res.status(502).json({ error: 'The assistant is unavailable right now. Please try again shortly.' });
  }
}
