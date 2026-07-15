import { useState } from 'react';
import { useRouter } from 'next/router';

export default function ClientLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/client-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed.');
      router.push('/client/dashboard');
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }

  return (
    <div className="wrap" style={{ maxWidth: 420 }}>
      <div className="panel">
        <div className="panel-title">Client portal login</div>
        <div className="hint" style={{ marginBottom: 14 }}>Use the email and password your agency gave you.</div>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>EMAIL</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label>PASSWORD</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button className="btn full" disabled={loading} type="submit">{loading ? 'Logging in…' : 'Log in'}</button>
          {error && <div className="error">{error}</div>}
        </form>
      </div>
    </div>
  );
}
