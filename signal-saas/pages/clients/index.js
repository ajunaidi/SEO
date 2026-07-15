import { useState, useEffect } from 'react';
import Link from 'next/link';
import { getUserFromReq } from '../../lib/auth';

export async function getServerSideProps({ req }) {
  const user = await getUserFromReq(req);
  if (!user) return { redirect: { destination: '/login', permanent: false } };
  return { props: {} };
}

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: '', websiteUrl: '', platform: 'wordpress',
    wpUrl: '', wpUser: '', wpAppPass: '',
    clientEmail: '', clientPassword: '', reportFrequency: 'monthly',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(null);

  useEffect(() => { loadClients(); }, []);

  async function loadClients() {
    const res = await fetch('/api/clients');
    if (res.ok) setClients((await res.json()).clients);
  }

  function update(field, value) { setForm((f) => ({ ...f, [field]: value })); }

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setCreated({ email: form.clientEmail, password: form.clientPassword, name: form.name });
      setShowForm(false);
      setForm({ name: '', websiteUrl: '', platform: 'wordpress', wpUrl: '', wpUser: '', wpAppPass: '', clientEmail: '', clientPassword: '', reportFrequency: 'monthly' });
      loadClients();
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }

  return (
    <div className="wrap">
      <div className="topbar" style={{ margin: '-28px -20px 20px', padding: '16px 20px' }}>
        <div className="brand">Signal — Clients</div>
        <Link href="/dashboard"><button className="ghost-btn">← Back to audit tool</button></Link>
      </div>

      {created && (
        <div className="panel" style={{ borderColor: 'var(--signal-geo)' }}>
          <div className="panel-title" style={{ color: 'var(--signal-geo)' }}>Client created — give them these login details</div>
          <div className="fix-code">
            Client portal: (your-app-url)/client/login{'\n'}
            Email: {created.email}{'\n'}
            Password: {created.password}
          </div>
          <div className="hint">This password is only shown once here — save it somewhere before closing this.</div>
        </div>
      )}

      <div className="panel">
        <div className="panel-title">Your clients</div>
        {clients.length === 0 && <div className="empty">No clients yet — add your first one below.</div>}
        {clients.map((c) => (
          <Link href={`/clients/${c.id}`} key={c.id} style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="history-item">
              <div>
                <div style={{ fontSize: 13 }}>{c.name}</div>
                <div className="mono" style={{ fontSize: 11, color: 'var(--dim)' }}>{c.websiteUrl} · {c.platform}</div>
              </div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--dim)' }}>{c.reportFrequency}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className="panel">
        {!showForm ? (
          <button className="btn" onClick={() => setShowForm(true)}>+ Add a client</button>
        ) : (
          <form onSubmit={submit}>
            <div className="panel-title">New client</div>
            <div className="grid2">
              <div className="field"><label>CLIENT / BUSINESS NAME</label><input type="text" required value={form.name} onChange={(e) => update('name', e.target.value)} /></div>
              <div className="field"><label>WEBSITE URL</label><input type="text" required value={form.websiteUrl} onChange={(e) => update('websiteUrl', e.target.value)} placeholder="https://clientsite.com" /></div>
            </div>
            <div className="field">
              <label>PLATFORM</label>
              <div className="toggle-group">
                <div className={`toggle-btn ${form.platform === 'wordpress' ? 'active' : ''}`} onClick={() => update('platform', 'wordpress')}>WordPress</div>
                <div className={`toggle-btn ${form.platform === 'custom' ? 'active' : ''}`} onClick={() => update('platform', 'custom')}>Custom / other</div>
              </div>
            </div>
            {form.platform === 'wordpress' && (
              <div className="grid2">
                <div className="field"><label>WP SITE URL</label><input type="text" value={form.wpUrl} onChange={(e) => update('wpUrl', e.target.value)} placeholder="https://clientsite.com" /></div>
                <div className="field"><label>WP USERNAME</label><input type="text" value={form.wpUser} onChange={(e) => update('wpUser', e.target.value)} /></div>
                <div className="field" style={{ gridColumn: '1 / -1' }}><label>WP APPLICATION PASSWORD</label><input type="text" value={form.wpAppPass} onChange={(e) => update('wpAppPass', e.target.value)} placeholder="xxxx xxxx xxxx xxxx" /></div>
              </div>
            )}
            <div className="grid2">
              <div className="field"><label>CLIENT LOGIN EMAIL</label><input type="email" required value={form.clientEmail} onChange={(e) => update('clientEmail', e.target.value)} /></div>
              <div className="field"><label>CLIENT LOGIN PASSWORD (you set this)</label><input type="text" required value={form.clientPassword} onChange={(e) => update('clientPassword', e.target.value)} /></div>
            </div>
            <div className="field">
              <label>REPORT FREQUENCY</label>
              <div className="toggle-group">
                <div className={`toggle-btn ${form.reportFrequency === '15day' ? 'active' : ''}`} onClick={() => update('reportFrequency', '15day')}>Every 15 days</div>
                <div className={`toggle-btn ${form.reportFrequency === 'monthly' ? 'active' : ''}`} onClick={() => update('reportFrequency', 'monthly')}>Monthly</div>
              </div>
            </div>
            <button className="btn full" disabled={loading} type="submit">{loading ? 'Creating…' : 'Create client'}</button>
            {error && <div className="error">{error}</div>}
          </form>
        )}
      </div>
    </div>
  );
}
