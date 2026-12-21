# sepify.com

The Sepify Shift marketing site, deployed on Vercel. Plain static files plus two small server functions.

## Files
- `index.html`: the homepage
- `contact.html`: the contact page (sepify.com/contact)
- `sepify-shift-tour.html`: the interactive tour embedded on the homepage (voiceover and music are inside the file)
- `favicon.svg`: the "s." icon
- `api/site.js`: tells the page whether to show the founding offer, the spots count and the chat
- `api/chat.js`: the AI assistant (Claude, or OpenAI if only that key is set). Each question and answer is saved to Supabase table `website_chat_logs` (via the `log_website_chat` function; no IP, name or email; auto-deleted after 12 months). Read them in Supabase → Table editor → website_chat_logs. Set `CHAT_LOGGING=off` in Vercel to stop saving.
- `api/_facts.js`: **what the assistant knows and its rules. Edit this to change its answers.**
- `api/contact.js`: sends contact form messages to support@sepify.com
- `api/_offer.js`: founding offer terms (Pro at $39 for the first 20 businesses) and the live spots count, read from the app at app.sepify.com/api/sepify-billing/founding (count shows at 5 or fewer left)

## Settings (Vercel → Project → Settings → Environment Variables)
| Name | What it is | Needed for |
|---|---|---|
| `ANTHROPIC_API_KEY` | Claude API key (console.anthropic.com) | The chat. Without it, the chat button stays hidden. |
| `SEPIFY_APP_URL` | Optional. Defaults to https://app.sepify.com | Where the founding count is read from |
| `RESEND_API_KEY` | Resend API key (resend.com), with sepify.com verified as a sending domain | Contact form sends by email. Without it, the form opens the visitor's email app. |
| `CONTACT_EMAIL` | Optional. Defaults to support@sepify.com | Contact email |

Never put keys in the website files. Only in Vercel's settings.

## Pages and SEO (Nov 2026)
- `restaurant-time-clock.html`: landing page for restaurant time clock searches (sepify.com/restaurant-time-clock)
- `employee-punch-in-system.html`: landing page for "employee punch in system", "easy way for employees to punch in", "clock in app" searches (sepify.com/employee-punch-in-system)
- `stop-buddy-punching.html`: landing page for "how to stop buddy punching" searches (sepify.com/stop-buddy-punching)
- Landing pages share the header and footer of `restaurant-time-clock.html`; each has its own FAQPage + BreadcrumbList data built from its visible FAQ. Footer links to all landing pages on every page.
- `site.css`: shared styles for the homepage and the restaurant page
- `og.png` (share image), `logo.png` (used in Google's structured data), `apple-touch-icon.png`
- Structured data: Organization, WebSite and SoftwareApplication on the homepage; FAQPage on both pages (built from each page's FAQ, so keep them matching); BreadcrumbList on the restaurant page
- Add new pages to `sitemap.xml`

**Plans (Nov 2026):** Essential $35 / Pro $65 per location per month ($350 / $650 a year), founding Pro $39 / $390 for the first 20. Prices live in the app and Stripe; the site only displays them.

**Free first (Dec 21, 2026):** everyone signs up free and starts on the Free plan (1 location, 5 employees, no card). The 14-day Pro trial is offered inside the app when they hit a limit (no card; without one they go back to Free). One Pro trial per business. Buttons say "Get started free".

**When the offer changes**, update it in all of these places: the homepage hero line, pricing card and guarantee box, FAQ "How does billing work?", final call to action, the chat chip, the homepage SoftwareApplication offer; `restaurant-time-clock.html`, `employee-punch-in-system.html` and `stop-buddy-punching.html` hero line, pricing section, FAQ price answers and final call to action; and `api/_facts.js`.

## Visitor analytics (Nov 2026)
- `analytics.js` (loaded on every page) turns on Vercel Web Analytics: page views, referrers, countries, devices. No cookies. **Only loads after the visitor accepts analytics in the consent banner.**
- Turn it on once in Vercel → Project → Analytics → Enable. Nothing shows until then.
- Funnel events (Vercel Pro plan only): `Section reached` (tour, face check, pricing, how it works, built for, faq, final call to action), `Get started` (where + plan), `Quiz finished`, `Tour opened`, `Chat opened`, `Chat question`, `Contact click`, `Contact sent`.
- Add a new event anywhere with `sepifyTrack('Name', { key: 'value' })`.

## Privacy & cookie consent (Nov 2026)
- `consent.js` (loaded on every page, before analytics.js): the cookie/privacy banner. Reject, Accept and Choose are equal; analytics are off until the visitor says yes (Quebec Law 25 / GDPR style). A browser Global Privacy Control signal counts as "no". The choice is kept 12 months in localStorage `sepify-consent`; bump `CONSENT_VERSION` to ask everyone again.
- Any link with `data-cookie-settings` reopens the choices (footer "Cookie settings" on every page).
- `privacy.html` (sepify.com/privacy): website privacy & cookie policy. **Update it whenever you add a tool that collects visitor data** (new analytics, pixels, chat provider, embeds).
- `fonts/`: fonts are self-hosted (no Google Fonts), so no visitor data goes to Google.
