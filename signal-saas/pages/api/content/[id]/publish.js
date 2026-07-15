import prisma from '../../../../lib/db';
import { getUserFromReq } from '../../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const { id } = req.query;
  const piece = await prisma.contentPiece.findUnique({ where: { id }, include: { client: true } });
  if (!piece || piece.client.agencyId !== user.id) return res.status(404).json({ error: 'Content not found.' });

  const client = piece.client;

  if (client.platform !== 'wordpress' || !client.wpUrl || !client.wpUser || !client.wpAppPass) {
    const updated = await prisma.contentPiece.update({
      where: { id },
      data: { status: 'published', publishNote: 'Custom site — no universal auto-publish available. Copy the HTML below into the page section your client wants updated.' },
    });
    return res.status(200).json({ content: updated, manual: true });
  }

  const base = client.wpUrl.replace(/\/$/, '');
  const auth = 'Basic ' + Buffer.from(`${client.wpUser}:${client.wpAppPass}`).toString('base64');

  try {
    const r = await fetch(`${base}/wp-json/wp/v2/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: auth },
      body: JSON.stringify({ title: piece.title, content: piece.body, status: 'draft' }),
    });
    if (!r.ok) {
      const errText = await r.text();
      const updated = await prisma.contentPiece.update({
        where: { id },
        data: { status: 'failed', publishNote: 'WordPress rejected the post: ' + errText.slice(0, 300) },
      });
      return res.status(200).json({ content: updated, manual: true });
    }
    const wpPost = await r.json();
    const updated = await prisma.contentPiece.update({
      where: { id },
      data: { status: 'published', publishedUrl: wpPost.link, publishNote: 'Created as a draft post on WordPress — review and hit Publish there.' },
    });
    res.status(200).json({ content: updated, manual: false });
  } catch (e) {
    const updated = await prisma.contentPiece.update({
      where: { id },
      data: { status: 'failed', publishNote: 'Could not reach the WordPress site: ' + e.message },
    });
    res.status(200).json({ content: updated, manual: true });
  }
}
