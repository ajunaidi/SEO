# Signal — SEO & AI Visibility (GEO) Toolkit

Single static HTML app. No backend, no build step. Runs entirely in the browser.
Users paste their own Google AI Studio (Gemini) API key inside the app — nothing is
sent to any server you own; calls go straight from the visitor's browser to
`generativelanguage.googleapis.com`.

## Deploy — GitHub + Vercel (5 minutes)

### 1. Push to GitHub
```bash
cd signal-tool
git init
git add .
git commit -m "Signal — SEO + GEO audit toolkit"
git branch -M main
git remote add origin https://github.com/<your-username>/signal-tool.git
git push -u origin main
```

### 2. Import into Vercel
1. Go to https://vercel.com/new
2. Import the `signal-tool` GitHub repo
3. Framework preset: **Other** (it's a static site — no build command needed)
4. Root directory: leave as `/`
5. Click **Deploy**

Vercel will serve `index.html` at your root URL automatically. That's it — no
environment variables needed since each visitor supplies their own Gemini key.

### 3. Custom domain (optional)
In the Vercel project → Settings → Domains → add your domain and follow the DNS
instructions shown there.

## Notes for going further
- **Multi-tenant / your own users:** right now each visitor's Gemini key and audit
  history are stored per-browser (via the in-app storage), not in a shared database.
  To turn this into a real multi-user SaaS with logins and billing, you'd add a
  backend (e.g. Vercel Serverless Functions + a database like Supabase/Postgres)
  and move the Gemini key server-side.
- **CORS on live URL fetching:** the on-page audit fetches target pages through a
  public read-only proxy from the visitor's browser. Some sites block this — the
  "Paste HTML instead" tab is the fallback.
- **WordPress auto-apply:** only works if the target WordPress site allows
  cross-origin REST requests. Many don't by default.
