import prisma from '../../../lib/db';
import { getUserFromReq } from '../../../lib/auth';

export default async function handler(req, res) {
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const { id } = req.query;
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client || client.agencyId !== user.id) return res.status(404).json({ error: 'Client not found.' });

  if (req.method === 'GET') {
    const [keywords, content, reports] = await Promise.all([
      prisma.keywordSuggestion.findMany({ where: { clientId: id }, orderBy: { createdAt: 'desc' } }),
      prisma.contentPiece.findMany({ where: { clientId: id }, orderBy: { createdAt: 'desc' } }),
      prisma.report.findMany({ where: { clientId: id }, orderBy: { createdAt: 'desc' } }),
    ]);
    const { wpAppPass, clientPasswordHash, ...safeClient } = client;
    return res.status(200).json({ client: safeClient, keywords, content, reports });
  }

  if (req.method === 'DELETE') {
    await prisma.client.delete({ where: { id } });
    return res.status(200).json({ ok: true });
  }

  res.status(405).json({ error: 'Method not allowed' });
}
