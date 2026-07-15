import Link from 'next/link';
import { PRICING } from '../lib/plans';

export default function Home() {
  return (
    <div className="wrap">
      <div className="panel" style={{ textAlign: 'center', padding: '48px 24px' }}>
        <div className="mono" style={{ color: 'var(--signal-geo)', letterSpacing: '.14em', fontSize: 11, textTransform: 'uppercase', marginBottom: 10 }}>
          SEO + AI VISIBILITY, ONE SCAN
        </div>
        <h1 style={{ fontSize: 36, marginBottom: 12 }}>Signal</h1>
        <p style={{ color: 'var(--dim)', maxWidth: 520, margin: '0 auto 24px', lineHeight: 1.6 }}>
          Audit any client's page for classic search engines and for the AI answer engines —
          ChatGPT, Perplexity, AI Overviews — then generate the fixes and the off-page plan to close the gap.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          <Link href="/signup"><button className="btn">Start free</button></Link>
          <Link href="/login"><button className="ghost-btn">Log in</button></Link>
        </div>
      </div>

      <div className="section-title">Pricing</div>
      <div className="pricing-grid">
        {PRICING.map((p) => (
          <div className="price-card" key={p.id}>
            <h3>{p.name}</h3>
            <div className="price">{p.price}</div>
            <div style={{ color: 'var(--dim)', fontSize: 13, marginBottom: 12 }}>{p.tagline}</div>
            <ul>
              {p.features.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
