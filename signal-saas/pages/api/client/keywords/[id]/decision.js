import prisma from '../../../../../lib/db';
import { getClientFromReq } from '../../../../../lib/clientAuth';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const client = await getClientFromReq(req);
  if (!client) return res.status(401).json({ error: 'Not logged in.' });

  const { id } = req.query;
  const { status } = req.body || {};
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });

  const kw = await prisma.keywordSuggestion.findUnique({ where: { id } });
  if (!kw || kw.clientId !== client.id) return res.status(404).json({ error: 'Keyword not found.' });

  const updated = await prisma.keywordSuggestion.update({ where: { id }, data: { status } });
  res.status(200).json({ keyword: updated });
}
