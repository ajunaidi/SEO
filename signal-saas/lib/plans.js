export const PLAN_LIMITS = {
  free: { auditsPerMonth: 3, fixes: false, offpage: false, finder: false, label: 'Free' },
  pro: { auditsPerMonth: 50, fixes: true, offpage: true, finder: true, label: 'Pro' },
  agency: { auditsPerMonth: 300, fixes: true, offpage: true, finder: true, label: 'Agency' },
};

const DEV_LIMITS = { auditsPerMonth: 9999, fixes: true, offpage: true, finder: true, label: 'Dev (billing disabled)' };

export function billingSkipped() {
  return process.env.SKIP_BILLING === 'true';
}

export function limitsFor(plan) {
  if (billingSkipped()) return DEV_LIMITS;
  return PLAN_LIMITS[plan] || PLAN_LIMITS.free;
}

export const PRICING = [
  {
    id: 'free',
    name: 'Free',
    price: '$0',
    tagline: 'Try it on a couple of pages',
    features: ['3 audits / month', 'Technical SEO + AI-visibility score', 'No fixes or off-page tools'],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '$15/mo',
    tagline: 'For a solo freelancer running client audits',
    features: ['50 audits / month', 'On-page fix generator + WordPress auto-apply', 'Off-page & GEO action plans', 'Live backlink finder'],
  },
  {
    id: 'agency',
    name: 'Agency',
    price: '$39/mo',
    tagline: 'For teams managing many clients',
    features: ['300 audits / month', 'Everything in Pro', 'Full client audit history', 'Priority support'],
  },
];
