import { clearClientSessionCookie } from '../../../lib/clientAuth';

export default async function handler(req, res) {
  clearClientSessionCookie(res);
  res.status(200).json({ ok: true });
}
