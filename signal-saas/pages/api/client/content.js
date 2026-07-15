import prisma from '../../../lib/db';
import { getClientFromReq } from '../../../lib/clientAuth';

export default async function handler(req, res) {
  const client = await getClientFromReq(req);
  if (!client) return res.status(401).json({ error: 'Not logged in.' });

  const content = await prisma.contentPiece.findMany({
    where: { clientId: client.id },
    orderBy: { createdAt: 'desc' },
  });
  res.status(200).json({ content });
}
