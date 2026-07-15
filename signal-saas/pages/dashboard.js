import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { getUserFromReq } from '../lib/auth';
import { limitsFor } from '../lib/plans';

export async function getServerSideProps({ req }) {
  const user = await getUserFromReq(req);
  if (!user) return { redirect: { destination: '/login', permanent: false } };
  return { props: { email: user.email, plan: user.plan } };
}

const scoreColor = (v) => (v >= 75 ? 'var(--signal-geo)' : v >= 45 ? 'var(--signal-seo)' : 'var(--warn)');

export default function Dashboard({ email, plan: initialPlan }) {
  const router = useRouter();
  const [me, setMe] = useState({ email, plan: initialPlan, limits: limitsFor(initialPlan), usedThisMonth: 0 });

  const [inputMode, setInputMode] = useState('url');
  const [url, setUrl] = useState('');
  const [html, setHtml] = useState('');
  const [brand, setBrand] = useState('');
  const [keyword, setKeyword] = useState('');
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState('');
  const [data, setData] = useState(null);

  const [fixMode, setFixMode] = useState('copy');
  const [wpUrl, setWpUrl] = useState('');
  const [wpSlug, setWpSlug] = useState('');
  const [wpUser, setWpUser] = useState('');
  const [wpAppPass, setWpAppPass] = useState('');
  const [fixes, setFixes] = useState(null);
  const [fixNote, setFixNote] = useState('');
  const [fixLoading, setFixLoading] = useState(false);
  const [fixError, setFixError] = useState('');

  const [plan, setPlanResult] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState('');

  const [finderText, setFinderText] = useState('');
  const [opportunities, setOpportunities] = useState([]);
  const [finderLoading, setFinderLoading] = useState(false);
  const [finderError, setFinderError] = useState('');
  const [outreach, setOutreach] = useState({});

  const [history, setHistory] = useState([]);
  const [clientsList, setClientsList] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('');

  useEffect(() => {
    refreshMe();
    loadHistory();
    fetch('/api/clients').then((r) => r.ok && r.json()).then((d) => d && setClientsList(d.clients));
  }, []);

  async function refreshMe() {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) setMe(await res.json());
    } catch (e) {}
  }

  async function loadHistory() {
    try {
      const res = await fetch('/api/audit/list');
      if (res.ok) {
        const d = await res.json();
        setHistory(d.audits || []);
      }
    } catch (e) {}
  }

  async function loadAudit(id) {
    const res = await fetch(`/api/audit/${id}`);
    if (res.ok) {
      const d = await res.json();
      setData(d);
      setFixes(null);
      setPlanResult(null);
      setOpportunities([]);
      setFinderText('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  async function runAudit() {
    setRunning(true);
    setRunError('');
    setData(null);
    try {
      const body = inputMode === 'url' ? { url, brand, keyword, clientId: selectedClientId || undefined } : { html, url, brand, keyword, clientId: selectedClientId || undefined };
      const res = await fetch('/api/audit/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Audit failed.');
      setData(d);
      setFixes(null);
      setPlanResult(null);
      setOpportunities([]);
      refreshMe();
      loadHistory();
    } catch (e) {
      setRunError(e.message);
    }
    setRunning(false);
  }

  async function generateFixes() {
    if (!data) return;
    setFixLoading(true);
    setFixError('');
    setFixNote('');
    try {
      const res = await fetch('/api/gemini/fixes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ auditId: data.id }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Failed to generate fixes.');
      setFixes(d.fixes);

      if (fixMode === 'wp') {
        const wpRes = await fetch('/api/wordpress/apply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            siteUrl: wpUrl, slug: wpSlug, wpUser, wpAppPass,
            title: d.fixes.title, metaDescription: d.fixes.metaDescription,
          }),
        });
        const wpData = await wpRes.json();
        setFixNote(wpRes.ok ? wpData.note : 'WordPress update failed: ' + wpData.error + ' — showing copy-paste fixes below.');
      }
    } catch (e) {
      setFixError(e.message);
    }
    setFixLoading(false);
  }

  async function generateOffPagePlan() {
    if (!data) return;
    setPlanLoading(true);
    setPlanError('');
    try {
      const res = await fetch('/api/gemini/offpage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ auditId: data.id }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Failed to generate plan.');
      setPlanResult(d.plan);
    } catch (e) {
      setPlanError(e.message);
    }
    setPlanLoading(false);
  }

  async function findOpportunities() {
    if (!data) return;
    setFinderLoading(true);
    setFinderError('');
    try {
      const res = await fetch('/api/gemini/finder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ auditId: data.id }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Search failed.');
      setFinderText(d.text || '');
      setOpportunities(d.sources || []);
    } catch (e) {
      setFinderError(e.message);
    }
    setFinderLoading(false);
  }

  async function draftOutreach(idx, opp) {
    setOutreach((o) => ({ ...o, [idx]: { loading: true } }));
    try {
      const res = await fetch('/api/gemini/outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ auditId: data.id, targetTitle: opp.title, targetUrl: opp.uri }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setOutreach((o) => ({ ...o, [idx]: { text: d.text } }));
    } catch (e) {
      setOutreach((o) => ({ ...o, [idx]: { error: e.message } }));
    }
  }

  async function upgrade(planId) {
    const res = await fetch('/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: planId }),
    });
    const d = await res.json();
    if (d.url) window.location.href = d.url;
    else alert(d.error || 'Could not start checkout.');
  }

  async function manageBilling() {
    const res = await fetch('/api/billing/portal', { method: 'POST' });
    const d = await res.json();
    if (d.url) window.location.href = d.url;
    else alert(d.error || 'No billing account yet — subscribe first.');
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  }

  const iconFor = (s) => (s === 'pass' ? '✓' : s === 'warn' ? '!' : '×');

  return (
    <div>
      <div className="topbar">
        <div className="brand">Signal</div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span className="plan-pill mono">{me.plan.toUpperCase()} · {me.usedThisMonth}/{me.limits.auditsPerMonth} audits this month</span>
          <Link href="/clients"><button className="ghost-btn">Clients</button></Link>
          {!me.devMode && <button className="ghost-btn" onClick={manageBilling}>Billing</button>}
          <button className="ghost-btn" onClick={logout}>Log out</button>
        </div>
      </div>

      <div className="wrap">
        <div className="panel">
          <div className="panel-title">CH.00 — Target</div>
          <div className="toggle-group">
            <div className={`toggle-btn ${inputMode === 'url' ? 'active' : ''}`} onClick={() => setInputMode('url')}>Fetch by URL</div>
            <div className={`toggle-btn ${inputMode === 'paste' ? 'active' : ''}`} onClick={() => setInputMode('paste')}>Paste HTML instead</div>
          </div>

          <div className="field">
            <label>PAGE URL</label>
            <input type="text" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://yourclient.com/landing-page" />
          </div>
          {inputMode === 'paste' && (
            <div className="field">
              <label>PAGE HTML SOURCE</label>
              <textarea value={html} onChange={(e) => setHtml(e.target.value)} placeholder="Paste the full page HTML source here" />
            </div>
          )}

          <div className="grid2">
            <div className="field">
              <label>BRAND / CLIENT NAME</label>
              <input type="text" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="e.g. Bright Path Dental" />
            </div>
            <div className="field">
              <label>TARGET KEYWORD OR QUESTION</label>
              <input type="text" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="e.g. best dentist in Lahore" />
            </div>
          </div>
          {clientsList.length > 0 && (
            <div className="field">
              <label>LINK TO CLIENT (optional — so this audit's score feeds their reports)</label>
              <select value={selectedClientId} onChange={(e) => setSelectedClientId(e.target.value)}
                style={{ width: '100%', background: 'var(--panel-2)', border: '1px solid var(--panel-border)', color: 'var(--ink)', padding: '11px 13px', borderRadius: 7, fontFamily: 'Public Sans', fontSize: 14 }}>
                <option value="">— none —</option>
                {clientsList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}

          <button className="btn full" onClick={runAudit} disabled={running}>{running ? 'Running audit…' : 'Run audit'}</button>
          {running && <div className="status-line"><div className="spinner" />Fetching + analyzing…</div>}
          {runError && <div className="error">{runError}</div>}
        </div>

        {data && (
          <>
            <div className="grid2">
              <div className="panel">
                <div className="panel-title">Signal meters</div>
                <div className="meter-rack">
                  <div className="meter">
                    <div className="meter-head"><span className="name">Search visibility</span><span className="value mono" style={{ color: 'var(--signal-seo)' }}>{data.seoScore}</span></div>
                    <div className="meter-band"><div className="meter-fill" style={{ width: `${data.seoScore}%`, background: 'var(--signal-seo)' }} /></div>
                    <div className="meter-ticks"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
                  </div>
                  <div className="meter">
                    <div className="meter-head"><span className="name">AI visibility (GEO)</span><span className="value mono" style={{ color: 'var(--signal-geo)' }}>{data.geoScore}</span></div>
                    <div className="meter-band"><div className="meter-fill" style={{ width: `${data.geoScore}%`, background: 'var(--signal-geo)' }} /></div>
                    <div className="meter-ticks"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
                  </div>
                </div>
              </div>
              <div className="panel">
                <div className="panel-title">Signal breakdown</div>
                {data.axes.map((a) => (
                  <div className="axis-row" key={a.label}>
                    <div className="axis-name">{a.label}</div>
                    <div className="axis-track"><div className="axis-fill" style={{ width: `${a.value}%`, background: scoreColor(a.value) }} /></div>
                    <div className="axis-val mono">{a.value}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="section-title">CH.01 — Technical SEO checks</div>
            <div className="checks-grid">
              {data.checks.map((c, i) => (
                <div className={`check ${c.status}`} key={i}>
                  <div className="mark">{iconFor(c.status)}</div>
                  <div><b>{c.title}</b><span>{c.detail}</span></div>
                </div>
              ))}
            </div>

            <div className="section-title cyan">CH.02 — AI engine simulated read</div>
            <div className="template-card">
              <b className="mono" style={{ color: 'var(--signal-geo)', textTransform: 'uppercase', fontSize: 11 }}>
                Estimated mention likelihood: {data.ai?.mentionLikelihood}
              </b>
              <br /><br />{data.ai?.simulatedAnswer}
            </div>

            <div className="section-title cyan">CH.03 — GEO citability checks</div>
            <div className="checks-grid">
              {data.geoChecks.map((c, i) => (
                <div className={`check ${c.status}`} key={i}>
                  <div className="mark">{iconFor(c.status)}</div>
                  <div><b>{c.title}</b><span>{c.detail}</span></div>
                </div>
              ))}
            </div>

            <div className="section-title">CH.04 — Priority recommendations</div>
            {(data.ai?.recommendations || []).map((r, i) => (
              <div className="reco" key={i}><b>{r.priority} priority — {r.title}</b>{r.detail}</div>
            ))}

            {/* ON-PAGE FIXES */}
            <div className="section-title">CH.05 — Fix it: on-page</div>
            <div className="panel">
              {!me.limits.fixes ? (
                <div className="hint">On-page fixes are a Pro/Agency feature. <button className="ghost-btn" onClick={() => upgrade('pro')}>Upgrade to Pro</button></div>
              ) : (
                <>
                  <div className="toggle-group">
                    <div className={`toggle-btn ${fixMode === 'copy' ? 'active' : ''}`} onClick={() => setFixMode('copy')}>Copy-paste fixes</div>
                    <div className={`toggle-btn ${fixMode === 'wp' ? 'active' : ''}`} onClick={() => setFixMode('wp')}>Auto-apply to WordPress</div>
                  </div>
                  {fixMode === 'wp' && (
                    <>
                      <div className="grid2">
                        <div className="field"><label>WORDPRESS SITE URL</label><input type="text" value={wpUrl} onChange={(e) => setWpUrl(e.target.value)} placeholder="https://client-site.com" /></div>
                        <div className="field"><label>PAGE/POST SLUG</label><input type="text" value={wpSlug} onChange={(e) => setWpSlug(e.target.value)} placeholder="best-dentist-lahore" /></div>
                      </div>
                      <div className="grid2">
                        <div className="field"><label>WP USERNAME</label><input type="text" value={wpUser} onChange={(e) => setWpUser(e.target.value)} /></div>
                        <div className="field"><label>WP APPLICATION PASSWORD</label><input type="text" value={wpAppPass} onChange={(e) => setWpAppPass(e.target.value)} placeholder="xxxx xxxx xxxx xxxx" /></div>
                      </div>
                      <div className="hint">Generate under WP Admin → Users → Profile → Application Passwords. Only title + meta description are auto-applied (the safe fields).</div>
                    </>
                  )}
                  <button className="btn full" onClick={generateFixes} disabled={fixLoading}>{fixLoading ? 'Generating…' : 'Generate on-page fixes'}</button>
                  {fixError && <div className="error">{fixError}</div>}
                  {fixNote && <div className="hint" style={{ marginTop: 10 }}>{fixNote}</div>}

                  {fixes && (
                    <div style={{ marginTop: 16 }}>
                      {fixes.title && <FixCard label="Title tag" content={fixes.title} />}
                      {fixes.metaDescription && <FixCard label="Meta description" content={fixes.metaDescription} />}
                      {fixes.h1Suggestion && <FixCard label="H1 suggestion" content={fixes.h1Suggestion} />}
                      {fixes.jsonLdFaq && <FixCard label="FAQ schema" content={fixes.jsonLdFaq} />}
                      {fixes.altTextSuggestions?.length > 0 && <FixCard label="Alt text suggestions" content={fixes.altTextSuggestions.map((a) => '• ' + a).join('\n')} />}
                      {fixes.thinContentParagraph && <FixCard label="Extra content paragraph" content={fixes.thinContentParagraph} />}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* OFF-PAGE PLAN */}
            <div className="section-title cyan">CH.06 — Off-page & GEO action plan</div>
            <div className="panel">
              {!me.limits.offpage ? (
                <div className="hint">Off-page plans are a Pro/Agency feature. <button className="ghost-btn" onClick={() => upgrade('pro')}>Upgrade to Pro</button></div>
              ) : (
                <>
                  <button className="btn full" style={{ background: 'linear-gradient(120deg,var(--signal-geo),var(--signal-seo))' }} onClick={generateOffPagePlan} disabled={planLoading}>
                    {planLoading ? 'Drafting…' : 'Generate off-page & GEO plan'}
                  </button>
                  {planError && <div className="error">{planError}</div>}
                  {plan && (
                    <div style={{ marginTop: 16 }}>
                      <PlanList title="Backlink strategy" items={plan.backlinkStrategy} />
                      <PlanList title="Local & business citations checklist" items={plan.citations} />
                      <PlanList title="GEO content ideas" items={plan.geoContentIdeas} />
                      <PlanList title="Digital PR ideas" items={plan.digitalPr} />
                      {plan.outreachEmailTemplate && (
                        <div className="plan-block">
                          <h3>Outreach email template</h3>
                          <div className="template-card">{plan.outreachEmailTemplate}</div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* BACKLINK FINDER */}
            <div className="section-title cyan">CH.07 — Backlink & citation finder (live search)</div>
            <div className="panel">
              {!me.limits.finder ? (
                <div className="hint">The backlink finder is a Pro/Agency feature. <button className="ghost-btn" onClick={() => upgrade('pro')}>Upgrade to Pro</button></div>
              ) : (
                <>
                  <div className="hint" style={{ marginBottom: 14 }}>
                    Uses live Google Search grounding to find real, currently-active, mostly free or low-cost opportunities — not fabricated links, not paid placements.
                    You still review and submit each one; that's what keeps this from looking like spam to Google.
                  </div>
                  <button className="btn full" style={{ background: 'linear-gradient(120deg,var(--signal-geo),var(--signal-seo))' }} onClick={findOpportunities} disabled={finderLoading}>
                    {finderLoading ? 'Searching…' : 'Find real backlink opportunities'}
                  </button>
                  {finderError && <div className="error">{finderError}</div>}
                  {finderText && <div className="template-card" style={{ marginTop: 14 }}>{finderText}</div>}
                  {opportunities.map((o, i) => (
                    <div className="fix-card" key={i}>
                      <div className="fix-card-head"><b>{o.title}</b><span className="badge manual">Verify & submit manually</span></div>
                      <div style={{ fontSize: 12.5, marginBottom: 8 }}><a href={o.uri} target="_blank" rel="noopener noreferrer">{o.uri}</a></div>
                      <button className="ghost-btn" onClick={() => draftOutreach(i, o)}>Draft outreach message</button>
                      {outreach[i]?.loading && <div className="status-line"><div className="spinner" />Drafting…</div>}
                      {outreach[i]?.text && <div className="template-card" style={{ marginTop: 10 }}>{outreach[i].text}</div>}
                      {outreach[i]?.error && <div className="error">{outreach[i].error}</div>}
                    </div>
                  ))}
                </>
              )}
            </div>
          </>
        )}

        <div className="panel">
          <div className="panel-title">Client audit history</div>
          {history.length === 0 ? (
            <div className="empty">No audits yet. Run one above.</div>
          ) : (
            history.map((h) => (
              <div className="history-item" key={h.id} onClick={() => loadAudit(h.id)}>
                <div>
                  <div style={{ fontSize: 12.5 }}>{h.brand ? h.brand + ' — ' : ''}{h.url}</div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--dim)' }}>{h.keyword || ''} · {new Date(h.createdAt).toLocaleDateString()}</div>
                </div>
                <div className="mono" style={{ fontSize: 11, color: 'var(--dim)' }}>SEO {h.seoScore} / GEO {h.geoScore}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function FixCard({ label, content }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="fix-card">
      <div className="fix-card-head"><b>{label}</b><span className="badge manual">Copy-paste</span></div>
      <div className="fix-code">
        {content}
        <div style={{ marginTop: 8 }}>
          <button className="ghost-btn" onClick={() => { navigator.clipboard.writeText(content); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
            {copied ? 'copied' : 'copy'}
          </button>
        </div>
      </div>
    </div>
  );
}

function PlanList({ title, items }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="plan-block">
      <h3>{title}</h3>
      <ul>{items.map((i, idx) => <li key={idx}>{i}</li>)}</ul>
    </div>
  );
}
