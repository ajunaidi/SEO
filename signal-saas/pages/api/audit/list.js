import prisma from '../../../lib/db';
import { getUserFromReq } from '../../../lib/auth';

export default async function handler(req, res) {
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const audits = await prisma.audit.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: { id: true, url: true, brand: true, keyword: true, seoScore: true, geoScore: true, createdAt: true },
  });
  res.status(200).json({ audits });
}
