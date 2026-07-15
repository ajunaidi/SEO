# Signal SaaS — full multi-user version

Proper multi-user SaaS: login, per-user audit history stored in a database, plan
limits, and Stripe billing. Your Gemini key lives on the server and is shared
across all customers — they pay you via subscription instead of bringing their
own key.

## What's inside
- **Next.js** app (pages + API routes) — one project, frontend and backend together
- **Prisma + PostgreSQL** — users, clients, keyword suggestions, content pieces, reports, audits
- **JWT cookie auth** — two separate logins: you (the agency) and your clients (their own portal)
- **Stripe** — subscription checkout, billing portal, webhook that syncs plan status (optional while `SKIP_BILLING=true`)
- **Gemini (Google AI Studio)** — server-side, on-page fixes, off-page/GEO plan, live backlink finder, keyword research, content writing
- Server-side page fetching for audits — no CORS/proxy issues like the static version had
- Server-side WordPress auto-apply (title + meta) and auto-draft new posts via the WP REST API
- Optional automatic 15-day/monthly report emailing via a Vercel Cron job + Resend

## The client workflow, end to end
1. You add a client under **/clients** — their site, WordPress details (if any), and you set them a login for **/client/login**.
2. On the client's page, click **"Research keywords"** — Gemini searches live and proposes keyword opportunities with reasons.
3. Your client logs into their own portal and **approves or rejects** each keyword — you never have to relay this by email.
4. Back on the client's page, click **"Generate content"** next to an approved keyword — a full SEO+GEO article is written.
5. Click **publish**: on WordPress it's pushed as a **draft post** (so you review before it goes live); on a custom site there's no universal way to auto-publish, so it's marked ready with clean copy to hand off or paste in yourself.
6. Reports generate on demand (button on the client's page) or automatically on schedule if you set up the cron + Resend (below) — your client sees them too in their own portal.

## Dev phase — skip billing entirely
Set `SKIP_BILLING="true"` (already the default in `.env.example`) and you can
ignore every Stripe variable for now. With this on:
- Every logged-in user automatically gets full access — all features unlocked, a
  high monthly audit cap — regardless of what's in their `plan` field.
- The "Billing" button and all "Upgrade" prompts are hidden in the dashboard.
- `/api/billing/*` routes respond with a friendly "disabled" message instead of
  erroring, so nothing breaks even without Stripe keys set.

### Turning billing back on later
1. Create two recurring Products/Prices in Stripe, copy their Price IDs into
   `STRIPE_PRICE_PRO` / `STRIPE_PRICE_AGENCY`.
2. Fill in `STRIPE_SECRET_KEY`.
3. Set up the webhook (see below) and fill in `STRIPE_WEBHOOK_SECRET`.
4. Set `SKIP_BILLING="false"` and redeploy. New signups default to the `free`
   plan; existing users keep whatever `plan` is stored for them in the database.

## 1. Local setup

```bash
npm install
cp .env.example .env.local   # then fill in the values, see below
npx prisma db push
npm run dev
```
Visit http://localhost:3000

### Getting each value in `.env.local`
- **DATABASE_URL** — free Postgres from https://neon.tech or https://supabase.com. Copy their connection string.
- **JWT_SECRET** — any long random string, e.g. run `openssl rand -hex 32`.
- **SKIP_BILLING** — leave as `"true"` for now (see "Dev phase" section above). No Stripe values are needed while this is true.
- **GEMINI_API_KEY** — from https://aistudio.google.com/apikey (your own key — this is what all customers' requests use).
- **STRIPE_...** — only needed once you set `SKIP_BILLING="false"`, see below.
- **NEXT_PUBLIC_APP_URL** — your deployed URL (or `http://localhost:3000` while developing).

## 2. Deploy — GitHub + Vercel

```bash
git init
git add .
git commit -m "Signal SaaS"
git branch -M main
git remote add origin https://github.com/<your-username>/signal-saas.git
git push -u origin main
```

Then:
1. https://vercel.com/new → import the repo
2. Framework preset: **Next.js** (auto-detected)
3. Add every variable from `.env.example` under Project Settings → Environment Variables (do this **before** the first deploy, or redeploy after adding them)
4. Deploy

The database schema now syncs automatically as part of the Vercel build (`prisma db push` is baked into the `build` script), so you don't need to run anything manually against the production database — every deploy makes sure the tables match `prisma/schema.prisma`.

## 3. Connect the Stripe webhook (skip this while `SKIP_BILLING="true"`)
1. Stripe Dashboard → Developers → Webhooks → Add endpoint
2. Endpoint URL: `https://your-app.vercel.app/api/billing/webhook`
3. Events to send: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`
4. Copy the generated **Signing secret** into `STRIPE_WEBHOOK_SECRET` (both locally and in Vercel), then redeploy.

## Plan limits
Edit `lib/plans.js` to change audits-per-month, feature gating, or pricing copy.
Free/Pro/Agency map to Stripe prices via `STRIPE_PRICE_PRO` / `STRIPE_PRICE_AGENCY`
— the Free plan needs no Stripe price since it never goes through checkout.

## Automatic reports (optional)
Without any extra setup, reports only generate when you click "Generate report
now" on a client's page. To make them run automatically every day (checking
which clients are due for their 15-day/monthly report) and email the client:
1. Set `CRON_SECRET` to any random string (in Vercel env vars).
2. Set up a Resend account (https://resend.com, free tier available), verify a
   sending domain, and put the API key in `RESEND_API_KEY` + your sending
   address in `RESEND_FROM_EMAIL`.
3. The included `vercel.json` already schedules `/api/cron/reports` to run
   daily at 6am UTC — Vercel automatically sends your `CRON_SECRET` as a
   Bearer token, so no extra wiring is needed once the env var is set.
4. Without Resend configured, this cron job still generates reports on
   schedule — it just won't email them; clients will still see them in their portal.

## Known limitations to know about
- **On-page fetch**: happens server-side, so it works on far more sites than
  a browser-based approach — a small number of sites still block bot user
  agents entirely. "Paste HTML instead" is always the fallback.
- **WordPress publishing**: new content is pushed as a **draft**, not published
  live — this is intentional so nothing goes out without a human glance. It
  requires the site's REST API to be reachable and Application Passwords enabled
  (default on modern WordPress).
- **Custom (non-WordPress) sites**: there's no universal API to auto-publish to
  an arbitrary custom site, so content there is generated and marked ready with
  copy-paste HTML, not auto-inserted.
- **Backlink finder**: lists real, currently-indexed opportunities via Google
  Search grounding — it does not and should not auto-submit anything. Directory
  and guest-post submissions need a human because of signup/CAPTCHA/verification,
  and mass automated submission risks Google penalizing the client's site as spam.
- **No tool can guarantee rankings.** This automates the work (research, content,
  on-page fixes, reporting) — actual ranking still depends on competition, time,
  and off-page authority that's genuinely earned, not manufactured.
