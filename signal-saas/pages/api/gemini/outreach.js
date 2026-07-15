import prisma from '../../../lib/db';
import { getUserFromReq } from '../../../lib/auth';
import { limitsFor } from '../../../lib/plans';
import { callGeminiText } from '../../../lib/gemini';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const limits = limitsFor(user.plan);
  if (!limits.finder) return res.status(403).json({ error: 'This is a Pro/Agency feature. Please upgrade.' });

  const { auditId, targetTitle, targetUrl } = req.body || {};
  const audit = await prisma.audit.findUnique({ where: { id: auditId } });
  if (!audit || audit.userId !== user.id) return res.status(404).json({ error: 'Audit not found.' });
  const d = JSON.parse(audit.dataJson);

  const prompt = `Write a short (under 130 words), specific, non-spammy outreach email to ${targetTitle} (${targetUrl}) asking to contribute a guest post or get listed, on behalf of ${d.brand || 'our client'} which is relevant to "${d.keyword || d.title}". Sound like a real person, not a template. Return only the email body, no subject line labeling, no markdown.`;

  try {
    const text = await callGeminiText(prompt);
    res.status(200).json({ text });
  } catch (e) {
    res.status(500).json({ error: 'Gemini call failed: ' + e.message });
  }
}
