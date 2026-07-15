import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { getClientFromReq } from '../../lib/clientAuth';

export async function getServerSideProps({ req }) {
  const client = await getClientFromReq(req);
  if (!client) return { redirect: { destination: '/client/login', permanent: false } };
  return { props: { name: client.name, websiteUrl: client.websiteUrl } };
}

export default function ClientDashboard({ name, websiteUrl }) {
  const router = useRouter();
  const [keywords, setKeywords] = useState([]);
  const [content, setContent] = useState([]);
  const [reports, setReports] = useState([]);
  const [deciding, setDeciding] = useState({});

  useEffect(() => { load(); }, []);

  async function load() {
    const [kRes, cRes, rRes] = await Promise.all([
      fetch('/api/client/keywords'),
      fetch('/api/client/content'),
      fetch('/api/client/reports'),
    ]);
    if (kRes.ok) setKeywords((await kRes.json()).keywords);
    if (cRes.ok) setContent((await cRes.json()).content);
    if (rRes.ok) setReports((await rRes.json()).reports);
  }

  async function decide(id, status) {
    setDeciding((s) => ({ ...s, [id]: true }));
    await fetch(`/api/client/keywords/${id}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    setDeciding((s) => ({ ...s, [id]: false }));
    load();
  }

  async function logout() {
    await fetch('/api/client-auth/logout', { method: 'POST' });
    router.push('/client/login');
  }

  const pending = keywords.filter((k) => k.status === 'pending');
  const decided = keywords.filter((k) => k.status !== 'pending');

  return (
    <div>
      <div className="topbar">
        <div className="brand">{name}</div>
        <button className="ghost-btn" onClick={logout}>Log out</button>
      </div>
      <div className="wrap">
        <div className="hint" style={{ marginBottom: 10 }}>{websiteUrl}</div>

        <div className="section-title">Keywords awaiting your decision</div>
        <div className="panel">
          {pending.length === 0 && <div className="empty">Nothing waiting right now — check back after your next keyword research round.</div>}
          {pending.map((k) => (
            <div className="fix-card" key={k.id}>
              <div className="fix-card-head"><b>{k.keyword}</b></div>
              <div style={{ fontSize: 13, color: 'var(--dim)', marginBottom: 10 }}>{k.reason}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn" onClick={() => decide(k.id, 'approved')} disabled={deciding[k.id]}>Approve</button>
                <button className="ghost-btn" onClick={() => decide(k.id, 'rejected')} disabled={deciding[k.id]}>Reject</button>
              </div>
            </div>
          ))}
        </div>

        <div className="section-title cyan">Decided keywords</div>
        <div className="panel">
          {decided.length === 0 && <div className="empty">None yet.</div>}
          {decided.map((k) => (
            <div className="history-item" key={k.id}>
              <div>{k.keyword}</div>
              <span className={`badge ${k.status === 'approved' ? 'applied' : 'failed'}`}>{k.status}</span>
            </div>
          ))}
        </div>

        <div className="section-title">Content progress</div>
        <div className="panel">
          {content.length === 0 && <div className="empty">Nothing published yet.</div>}
          {content.map((c) => (
            <div className="history-item" key={c.id}>
              <div>
                <div style={{ fontSize: 13 }}>{c.title}</div>
                <div className="mono" style={{ fontSize: 11, color: 'var(--dim)' }}>{c.keyword}</div>
              </div>
              <span className={`badge ${c.status === 'published' ? 'applied' : 'manual'}`}>{c.status}</span>
            </div>
          ))}
        </div>

        <div className="section-title cyan">Your reports</div>
        <div className="panel">
          {reports.length === 0 && <div className="empty">Your first report will appear here once one is generated.</div>}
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
