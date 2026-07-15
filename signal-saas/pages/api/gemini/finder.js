import prisma from '../../../lib/db';
import { getUserFromReq } from '../../../lib/auth';
import { limitsFor } from '../../../lib/plans';
import { callGeminiGrounded } from '../../../lib/gemini';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const limits = limitsFor(user.plan);
  if (!limits.finder) return res.status(403).json({ error: 'The backlink finder is a Pro/Agency feature. Please upgrade.' });

  const { auditId } = req.body || {};
  const audit = await prisma.audit.findUnique({ where: { id: auditId } });
  if (!audit || audit.userId !== user.id) return res.status(404).json({ error: 'Audit not found.' });
  const d = JSON.parse(audit.dataJson);
  const niche = d.keyword || d.title || d.host;

  const prompt = `Search the web right now for real, currently active guest-post opportunities, resource-page link opportunities, and relevant business/niche directories for this topic: "${niche}". Strongly prefer options that are free or low-cost to use (no submission fee, free directory tier, or free guest-post exchange) — skip anything that looks like a paid-placement or pay-to-list scheme. Prefer pages that literally say things like "write for us", "submit a guest post", "add your listing", or are known free niche/local directories. For each one found, list: the site name, its URL, whether it's free or low-cost, and a one-line reason it's relevant. Give 6-10 results if possible. Be concise, plain list format.`;

  try {
    const result = await callGeminiGrounded(prompt);
    res.status(200).json(result);
  } catch (e) {
    res.status(500).json({ error: 'Search failed: ' + e.message });
  }
}
