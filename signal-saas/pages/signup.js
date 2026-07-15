import { useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';

export default function Signup() {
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
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Signup failed.');
      router.push('/dashboard');
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }

  return (
    <div className="wrap" style={{ maxWidth: 420 }}>
      <div className="panel">
        <div className="panel-title">Create your account</div>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>EMAIL</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label>PASSWORD (6+ characters)</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
          </div>
          <button className="btn full" disabled={loading} type="submit">{loading ? 'Creating…' : 'Sign up'}</button>
          {error && <div className="error">{error}</div>}
        </form>
        <div className="hint">Already have an account? <Link href="/login">Log in</Link></div>
      </div>
    </div>
  );
}
