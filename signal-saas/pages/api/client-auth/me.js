import { getClientFromReq } from '../../../lib/clientAuth';

export default async function handler(req, res) {
  const client = await getClientFromReq(req);
  if (!client) return res.status(401).json({ error: 'Not logged in.' });
  res.status(200).json({ id: client.id, name: client.name, websiteUrl: client.websiteUrl, email: client.clientEmail });
}
