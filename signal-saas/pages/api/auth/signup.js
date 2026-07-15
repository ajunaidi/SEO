import prisma from '../../../lib/db';
import { hashPassword, signToken, setSessionCookie } from '../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { email, password } = req.body || {};
  if (!email || !password || password.length < 6) {
    return res.status(400).json({ error: 'Email and a password (6+ characters) are required.' });
  }
  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) return res.status(400).json({ error: 'An account with that email already exists.' });

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({ data: { email: email.toLowerCase(), passwordHash } });
  const token = signToken(user.id);
  setSessionCookie(res, token);
  res.status(200).json({ ok: true, email: user.email, plan: user.plan });
}
