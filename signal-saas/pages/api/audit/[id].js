import prisma from '../../../lib/db';
import { getUserFromReq } from '../../../lib/auth';

export default async function handler(req, res) {
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const { id } = req.query;
  const audit = await prisma.audit.findUnique({ where: { id } });
  if (!audit || audit.userId !== user.id) return res.status(404).json({ error: 'Audit not found.' });

  res.status(200).json({ id: audit.id, ...JSON.parse(audit.dataJson) });
}
