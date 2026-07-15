import Stripe from 'stripe';
import { getUserFromReq } from '../../../lib/auth';
import { billingSkipped } from '../../../lib/plans';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (billingSkipped() || !process.env.STRIPE_SECRET_KEY) {
    return res.status(503).json({ error: 'Billing is disabled in dev mode — all features are already unlocked.' });
  }

  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const { plan } = req.body || {};
  const priceMap = { pro: process.env.STRIPE_PRICE_PRO, agency: process.env.STRIPE_PRICE_AGENCY };
  const price = priceMap[plan];
  if (!price) return res.status(400).json({ error: 'Unknown plan.' });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price, quantity: 1 }],
      customer_email: user.stripeCustomerId ? undefined : user.email,
      customer: user.stripeCustomerId || undefined,
      success_url: `${appUrl}/dashboard?billing=success`,
      cancel_url: `${appUrl}/dashboard?billing=cancelled`,
      metadata: { userId: user.id, plan },
    });
    res.status(200).json({ url: session.url });
  } catch (e) {
    res.status(500).json({ error: 'Stripe error: ' + e.message });
  }
}
