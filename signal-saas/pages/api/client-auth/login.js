import prisma from '../../../lib/db';
import { verifyPassword } from '../../../lib/auth';
import { signClientToken, setClientSessionCookie } from '../../../lib/clientAuth';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password required.' });

  const client = await prisma.client.findUnique({ where: { clientEmail: email.toLowerCase() } });
  if (!client) return res.status(401).json({ error: 'Invalid email or password.' });

  const ok = await verifyPassword(password, client.clientPasswordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid email or password.' });

  const token = signClientToken(client.id);
  setClientSessionCookie(res, token);
  res.status(200).json({ ok: true, name: client.name });
}
