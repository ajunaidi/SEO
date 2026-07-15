import { getUserFromReq } from '../../../lib/auth';
import { limitsFor, billingSkipped } from '../../../lib/plans';
import prisma from '../../../lib/db';

export default async function handler(req, res) {
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Not logged in.' });

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  const usedThisMonth = await prisma.audit.count({ where: { userId: user.id, createdAt: { gte: startOfMonth } } });
  const limits = limitsFor(user.plan);

  res.status(200).json({
    email: user.email,
    plan: user.plan,
    limits,
    usedThisMonth,
    devMode: billingSkipped(),
  });
}
