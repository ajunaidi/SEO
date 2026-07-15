import jwt from 'jsonwebtoken';
import prisma from './db';

const COOKIE_NAME = 'signal_client_session';
const JWT_SECRET = process.env.JWT_SECRET;

export function signClientToken(clientId) {
  return jwt.sign({ cid: clientId }, JWT_SECRET, { expiresIn: '60d' });
}

export function setClientSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? 'Secure; ' : '';
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${token}; HttpOnly; Path=/; Max-Age=${60 * 60 * 24 * 60}; SameSite=Lax; ${secure}`
  );
}

export function clearClientSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`);
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  raw.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx === -1) return;
    out[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
  });
  return out;
}

export async function getClientFromReq(req) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const client = await prisma.client.findUnique({ where: { id: payload.cid } });
    return client;
  } catch (e) {
    return null;
  }
}
