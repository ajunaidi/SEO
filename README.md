# Signal — SEO & AI Visibility (GEO) Toolkit

This zip has **two versions** — pick based on where you are right now.

## 📁 signal-tool/  — static, single-file version
No login, no database, no billing. Each visitor pastes their *own* Gemini key
into the browser. Fastest to deploy (just GitHub + Vercel, zero config), good
for personal use or a quick demo link to send a client.
→ See `signal-tool/README.md`

## 📁 signal-saas/  — full multi-user SaaS version
Real product: your login + your clients' own portal login, keyword research →
client approval → content generation → WordPress draft publishing, scheduled
reports, and optional Stripe billing (skippable during dev via `SKIP_BILLING=true`).
→ See `signal-saas/README.md` (setup + deploy steps, env vars, Stripe/cron/email setup)

## Recommended path
1. Deploy `signal-tool/` today if you just want something live in 5 minutes.
2. Move to `signal-saas/` when you're ready to run real clients through the
   full workflow — it needs a free Postgres database (Neon/Supabase), takes
   about 10 minutes to set up, steps are in its README.

## Design
Both versions share a "control console" visual language — a dark instrument
housing with warm, lit data panels, and paired copper/petrol-teal signal
meters for the two visibility scores (search vs AI-answer-engine) — built to
read as a professional monitoring tool, not a generic AI-generated template.
