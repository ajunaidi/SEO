import Stripe from 'stripe';
import prisma from '../../../lib/db';
import { billingSkipped } from '../../../lib/plans';

export const config = {
  api: { bodyParser: false },
};

function buffer(readable) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    readable.on('data', (chunk) => chunks.push(chunk));
    readable.on('end', () => resolve(Buffer.concat(chunks)));
    readable.on('error', reject);
  });
}

function planFromPriceId(priceId) {
  if (priceId === process.env.STRIPE_PRICE_PRO) return 'pro';
  if (priceId === process.env.STRIPE_PRICE_AGENCY) return 'agency';
  return 'free';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (billingSkipped() || !process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    return res.status(200).json({ received: true, note: 'Billing disabled in dev mode — webhook ignored.' });
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const sig = req.headers['stripe-signature'];
  const buf = await buffer(req);

  let event;
  try {
    event = stripe.webhooks.constructEvent(buf, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    return res.status(400).send(`Webhook signature verification failed: ${e.message}`);
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const userId = session.metadata?.userId;
      if (userId) {
        const subscription = await stripe.subscriptions.retrieve(session.subscription);
        const priceId = subscription.items.data[0]?.price?.id;
        const plan = planFromPriceId(priceId);
        await prisma.user.update({
          where: { id: userId },
          data: { stripeCustomerId: session.customer, stripeSubscriptionId: session.subscription, plan },
        });
      }
    }

    if (event.type === 'customer.subscription.updated') {
      const sub = event.data.object;
      const priceId = sub.items.data[0]?.price?.id;
      const plan = sub.status === 'active' || sub.status === 'trialing' ? planFromPriceId(priceId) : 'free';
      const user = await prisma.user.findFirst({ where: { stripeCustomerId: sub.customer } });
      if (user) await prisma.user.update({ where: { id: user.id }, data: { plan } });
    }

    if (event.type === 'customer.subscription.deleted') {
      const sub = event.data.object;
      const user = await prisma.user.findFirst({ where: { stripeCustomerId: sub.customer } });
      if (user) await prisma.user.update({ where: { id: user.id }, data: { plan: 'free', stripeSubscriptionId: null } });
    }

    res.status(200).json({ received: true });
  } catch (e) {
    console.error('Webhook handler error:', e);
    res.status(500).json({ error: 'Webhook handler failed.' });
  }
}
