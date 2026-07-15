import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { getUserFromReq } from '../../lib/auth';

export async function getServerSideProps({ req }) {
  const user = await getUserFromReq(req);
  if (!user) return { redirect: { destination: '/login', permanent: false } };
  return { props: {} };
}

export default function ClientDetail() {
  const router = useRouter();
  const { id } = router.query;

  const [client, setClient] = useState(null);
  const [keywords, setKeywords] = useState([]);
  const [content, setContent] = useState([]);
  const [reports, setReports] = useState([]);

  const [seedTopic, setSeedTopic] = useState('');
  const [researching, setResearching] = useState(false);
  const [researchError, setResearchError] = useState('');

  const [genLoading, setGenLoading] = useState({});
  const [pubLoading, setPubLoading] = useState({});
  const [reportLoading, setReportLoading] = useState(false);

  useEffect(() => { if (id) load(); }, [id]);

  async function load() {
    const res = await fetch(`/api/clients/${id}`);
    if (res.ok) {
      const d = await res.json();
      setClient(d.client);
      setKeywords(d.keywords);
      setContent(d.content);
      setReports(d.reports);
    }
  }

  async function research() {
    setResearching(true);
    setResearchError('');
    try {
      const res = await fetch(`/api/clients/${id}/keywords/research`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seedTopic }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      load();
    } catch (e) {
      setResearchError(e.message);
    }
    setResearching(false);
  }

  async function generateContent(keywordId) {
    setGenLoading((s) => ({ ...s, [keywordId]: true }));
    try {
      const res = await fetch(`/api/clients/${id}/content/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keywordId }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      load();
    } catch (e) {
      alert(e.message);
    }
    setGenLoading((s) => ({ ...s, [keywordId]: false }));
  }

  async function publish(contentId) {
    setPubLoading((s) => ({ ...s, [contentId]: true }));
    try {
      const res = await fetch(`/api/content/${contentId}/publish`, { method: 'POST' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      load();
    } catch (e) {
      alert(e.message);
    }
    setPubLoading((s) => ({ ...s, [contentId]: false }));
  }

  async function generateReport() {
    setReportLoading(true);
    try {
      const res = await fetch(`/api/clients/${id}/reports/generate`, { method: 'POST' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      load();
    } catch (e) {
      alert(e.message);
    }
    setReportLoading(false);
  }

  if (!client) return <div className="wrap">Loading…</div>;

  const pending = keywords.filter((k) => k.status === 'pending');
  const approved = keywords.filter((k) => k.status === 'approved');
  const rejected = keywords.filter((k) => k.status === 'rejected');

  return (
    <div className="wrap">
      <div className="topbar" style={{ margin: '-28px -20px 20px', padding: '16px 20px' }}>
        <div className="brand">{client.name}</div>
        <Link href="/clients"><button className="ghost-btn">← All clients</button></Link>
      </div>

      <div className="panel">
        <div className="panel-title">Client details</div>
        <div style={{ fontSize: 13, color: 'var(--dim)' }}>{client.websiteUrl} · {client.platform} · reports {client.reportFrequency}</div>
      </div>

      <div className="section-title">Keyword research</div>
      <div className="panel">
        <div className="field">
          <label>SEED TOPIC (optional — defaults to client name)</label>
          <input type="text" value={seedTopic} onChange={(e) => setSeedTopic(e.target.value)} placeholder="e.g. dental implants Lahore" />
        </div>
        <button className="btn full" onClick={research} disabled={researching}>{researching ? 'Researching…' : 'Research keywords (live search)'}</button>
        {researchError && <div className="error">{researchError}</div>}
      </div>

      <div className="section-title">Awaiting client approval ({pending.length})</div>
      <div className="panel">
        {pending.length === 0 && <div className="empty">Nothing pending — research some keywords above, or the client hasn't decided yet.</div>}
        {pending.map((k) => (
          <div className="fix-card" key={k.id}>
            <div className="fix-card-head"><b>{k.keyword}</b><span className="badge manual">Pending client decision</span></div>
            <div style={{ fontSize: 12.5, color: 'var(--dim)' }}>{k.reason}</div>
          </div>
        ))}
      </div>

      <div className="section-title cyan">Approved keywords ({approved.length})</div>
      <div className="panel">
        {approved.length === 0 && <div className="empty">None approved yet.</div>}
        {approved.map((k) => {
          const existingContent = content.find((c) => c.keyword === k.keyword);
          return (
            <div className="fix-card" key={k.id}>
              <div className="fix-card-head"><b>{k.keyword}</b><span className="badge applied">Approved</span></div>
              <div style={{ fontSize: 12.5, color: 'var(--dim)', marginBottom: 8 }}>{k.reason}</div>
              {!existingContent ? (
                <button className="ghost-btn" onClick={() => generateContent(k.id)} disabled={genLoading[k.id]}>
                  {genLoading[k.id] ? 'Writing…' : 'Generate content'}
                </button>
              ) : (
                <div className="hint">Content already generated — see Content section below.</div>
              )}
            </div>
          );
        })}
      </div>

      <div className="section-title">Content</div>
      <div className="panel">
        {content.length === 0 && <div className="empty">No content generated yet.</div>}
        {content.map((c) => (
          <div className="fix-card" key={c.id}>
            <div className="fix-card-head">
              <b>{c.title}</b>
              <span className={`badge ${c.status === 'published' ? 'applied' : c.status === 'failed' ? 'failed' : 'manual'}`}>{c.status}</span>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--dim)', marginBottom: 8 }}>keyword: {c.keyword}</div>
            {c.publishNote && <div className="hint" style={{ marginBottom: 8 }}>{c.publishNote}</div>}
            {c.publishedUrl && <div style={{ marginBottom: 8 }}><a href={c.publishedUrl} target="_blank" rel="noopener noreferrer">{c.publishedUrl}</a></div>}
            {c.status === 'draft' && (
              <button className="ghost-btn" onClick={() => publish(c.id)} disabled={pubLoading[c.id]}>
                {pubLoading[c.id] ? 'Publishing…' : client.platform === 'wordpress' ? 'Push to WordPress (as draft)' : 'Mark ready + get copy'}
              </button>
            )}
            <details style={{ marginTop: 10 }}>
              <summary style={{ cursor: 'pointer', fontSize: 12, color: 'var(--dim)' }}>View / copy full content</summary>
              <div className="fix-code" style={{ marginTop: 8 }} dangerouslySetInnerHTML={{ __html: c.body }} />
            </details>
          </div>
        ))}
      </div>

      <div className="section-title cyan">Reports</div>
      <div className="panel">
        <button className="btn full" onClick={generateReport} disabled={reportLoading}>{reportLoading ? 'Generating…' : 'Generate report now'}</button>
        <div className="hint">Reports also auto-generate on schedule (see README for the cron + email setup) — this button lets you create one on demand.</div>
        <div style={{ marginTop: 16 }}>
          {reports.map((r) => (
            <div className="fix-card" key={r.id}>
              <div className="fix-card-head"><b>{r.periodLabel}</b><span className="badge manual">SEO {r.seoScore ?? '—'} / GEO {r.geoScore ?? '—'}</span></div>
              <div className="template-card">{r.summary}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
