import prisma from '../../../lib/db';
import { getUserFromReq, hashPassword } from '../../../lib/auth';

export default async function handler(req, res) {
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  if (req.method === 'GET') {
    const clients = await prisma.client.findMany({
      where: { agencyId: user.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, name: true, websiteUrl: true, platform: true, clientEmail: true,
        reportFrequency: true, lastReportAt: true, createdAt: true,
      },
    });
    return res.status(200).json({ clients });
  }

  if (req.method === 'POST') {
    const { name, websiteUrl, platform, wpUrl, wpUser, wpAppPass, clientEmail, clientPassword, reportFrequency } = req.body || {};
    if (!name || !websiteUrl || !clientEmail || !clientPassword) {
      return res.status(400).json({ error: 'Name, website URL, client email, and a client password are required.' });
    }
    const existing = await prisma.client.findUnique({ where: { clientEmail: clientEmail.toLowerCase() } });
    if (existing) return res.status(400).json({ error: 'A client with that login email already exists.' });

    const clientPasswordHash = await hashPassword(clientPassword);
    const client = await prisma.client.create({
      data: {
        agencyId: user.id, name, websiteUrl,
        platform: platform || 'wordpress',
        wpUrl: wpUrl || null, wpUser: wpUser || null, wpAppPass: wpAppPass || null,
        clientEmail: clientEmail.toLowerCase(), clientPasswordHash,
        reportFrequency: reportFrequency || 'monthly',
      },
    });
    return res.status(200).json({ client: { id: client.id, name: client.name } });
  }

  res.status(405).json({ error: 'Method not allowed' });
}
