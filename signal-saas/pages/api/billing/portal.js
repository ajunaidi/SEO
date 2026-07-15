import Stripe from 'stripe';
import { getUserFromReq } from '../../../lib/auth';
import { billingSkipped } from '../../../lib/plans';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (billingSkipped() || !process.env.STRIPE_SECRET_KEY) {
    return res.status(503).json({ error: 'Billing is disabled in dev mode.' });
  }

  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });
  if (!user.stripeCustomerId) return res.status(400).json({ error: 'No billing account yet — subscribe to a plan first.' });

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${appUrl}/dashboard`,
    });
    res.status(200).json({ url: session.url });
  } catch (e) {
    res.status(500).json({ error: 'Stripe error: ' + e.message });
  }
}
