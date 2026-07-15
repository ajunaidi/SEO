import prisma from '../../../../../lib/db';
import { getUserFromReq } from '../../../../../lib/auth';
import { callGeminiText } from '../../../../../lib/gemini';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const { id } = req.query;
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client || client.agencyId !== user.id) return res.status(404).json({ error: 'Client not found.' });

  const since = client.lastReportAt || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [latestAudit, publishedContent, approvedKeywords] = await Promise.all([
    prisma.audit.findFirst({ where: { clientId: id }, orderBy: { createdAt: 'desc' } }),
    prisma.contentPiece.findMany({ where: { clientId: id, status: 'published', createdAt: { gte: since } } }),
    prisma.keywordSuggestion.findMany({ where: { clientId: id, status: 'approved', createdAt: { gte: since } } }),
  ]);

  const periodLabel = `${since.toLocaleDateString()} — ${new Date().toLocaleDateString()}`;

  const prompt = `Write a short, plain-English progress report (250-350 words) for a non-technical client about their SEO + AI-visibility (GEO) work, covering this period: ${periodLabel}.
Current SEO score: ${latestAudit?.seoScore ?? 'not yet audited'}, GEO score: ${latestAudit?.geoScore ?? 'not yet audited'}.
Keywords approved and targeted this period: ${approvedKeywords.map((k) => k.keyword).join(', ') || 'none yet'}.
New content published this period: ${publishedContent.map((c) => c.title).join('; ') || 'none yet'}.
Write it warmly but professionally, explain what was done, why it matters, and one clear next step. No markdown headers, just plain paragraphs.`;

  let summary;
  try {
    summary = await callGeminiText(prompt);
  } catch (e) {
    summary = `Report for ${periodLabel}. SEO score: ${latestAudit?.seoScore ?? 'n/a'}, GEO score: ${latestAudit?.geoScore ?? 'n/a'}. Keywords approved: ${approvedKeywords.map((k) => k.keyword).join(', ') || 'none'}. Content published: ${publishedContent.map((c) => c.title).join('; ') || 'none'}.`;
  }

  const report = await prisma.report.create({
    data: {
      clientId: id, periodLabel, summary,
      seoScore: latestAudit?.seoScore, geoScore: latestAudit?.geoScore,
    },
  });
  await prisma.client.update({ where: { id }, data: { lastReportAt: new Date() } });

  res.status(200).json({ report });
}
