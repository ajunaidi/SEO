import prisma from '../../../lib/db';
import { getUserFromReq } from '../../../lib/auth';
import { limitsFor } from '../../../lib/plans';
import { callGeminiJSON } from '../../../lib/gemini';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const limits = limitsFor(user.plan);
  if (!limits.offpage) return res.status(403).json({ error: 'Off-page plans are a Pro/Agency feature. Please upgrade.' });

  const { auditId } = req.body || {};
  const audit = await prisma.audit.findUnique({ where: { id: auditId } });
  if (!audit || audit.userId !== user.id) return res.status(404).json({ error: 'Audit not found.' });
  const d = JSON.parse(audit.dataJson);

  const prompt = `You are an off-page SEO + GEO (generative-engine-optimization) strategist working for an agency on a tight budget. Return ONLY raw JSON (no markdown fences) in this exact shape:
{"backlinkStrategy":["4-6 specific, realistic types of sites/content partnerships worth pursuing for this niche, phrased as action items, prioritizing free or low-cost approaches over paid placements, not fabricated real domain names"],"citations":["6-10 well-known, real local/business directories or platforms relevant to this niche worth listing on — prefer ones with a free tier"],"geoContentIdeas":["4-6 concrete content pieces this site could publish that AI answer engines are likely to cite"],"outreachEmailTemplate":"one complete, ready-to-send backlink/guest-post outreach email template, under 150 words, with [placeholders]","digitalPr":["3-4 ideas for earning press/mentions that also build AI-engine authority, favoring low-cost/organic approaches"]}

Brand: ${d.brand || '(not provided)'}
Niche/topic inferred from keyword: ${d.keyword || '(not provided)'}
Page URL: ${d.pageUrl}
Current AI mention likelihood: ${d.ai?.mentionLikelihood || 'unknown'}
Current authority signal gaps: ${d.geoChecks.filter((c) => c.status !== 'pass').map((c) => c.title).join('; ') || 'none major'}`;

  try {
    const plan = await callGeminiJSON(prompt);
    res.status(200).json({ plan });
  } catch (e) {
    res.status(500).json({ error: 'Gemini call failed: ' + e.message });
  }
}
