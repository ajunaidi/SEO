import prisma from '../../../lib/db';
import { callGeminiText } from '../../../lib/gemini';
import { sendEmail, emailConfigured } from '../../../lib/email';

const FREQ_DAYS = { '15day': 15, monthly: 30 };

export default async function handler(req, res) {
  const authHeader = req.headers['authorization'] || '';
  const bearerOk = process.env.CRON_SECRET && authHeader === `Bearer ${process.env.CRON_SECRET}`;
  const fallbackOk = process.env.CRON_SECRET && (req.headers['x-cron-secret'] || req.query.secret) === process.env.CRON_SECRET;
  if (!process.env.CRON_SECRET || (!bearerOk && !fallbackOk)) {
    return res.status(401).json({ error: 'Unauthorized.' });
  }

  const clients = await prisma.client.findMany();
  const results = [];

  for (const client of clients) {
    const daysNeeded = FREQ_DAYS[client.reportFrequency] || 30;
    const due = !client.lastReportAt || (Date.now() - new Date(client.lastReportAt).getTime()) / (1000 * 60 * 60 * 24) >= daysNeeded;
    if (!due) continue;

    try {
      const since = client.lastReportAt || new Date(Date.now() - daysNeeded * 24 * 60 * 60 * 1000);
      const [latestAudit, publishedContent, approvedKeywords] = await Promise.all([
        prisma.audit.findFirst({ where: { clientId: client.id }, orderBy: { createdAt: 'desc' } }),
        prisma.contentPiece.findMany({ where: { clientId: client.id, status: 'published', createdAt: { gte: since } } }),
        prisma.keywordSuggestion.findMany({ where: { clientId: client.id, status: 'approved', createdAt: { gte: since } } }),
      ]);
      const periodLabel = `${since.toLocaleDateString()} — ${new Date().toLocaleDateString()}`;
      const prompt = `Write a short, plain-English progress report (250-350 words) for a non-technical client about their SEO + AI-visibility (GEO) work, covering: ${periodLabel}.
Current SEO score: ${latestAudit?.seoScore ?? 'not yet audited'}, GEO score: ${latestAudit?.geoScore ?? 'not yet audited'}.
Keywords approved this period: ${approvedKeywords.map((k) => k.keyword).join(', ') || 'none yet'}.
New content published: ${publishedContent.map((c) => c.title).join('; ') || 'none yet'}.
Warm but professional, plain paragraphs, one clear next step.`;

      let summary;
      try {
        summary = await callGeminiText(prompt);
      } catch (e) {
        summary = `Report for ${periodLabel}. SEO score: ${latestAudit?.seoScore ?? 'n/a'}, GEO score: ${latestAudit?.geoScore ?? 'n/a'}.`;
      }

      const report = await prisma.report.create({
        data: { clientId: client.id, periodLabel, summary, seoScore: latestAudit?.seoScore, geoScore: latestAudit?.geoScore },
      });

      let emailed = false;
      if (emailConfigured()) {
        await sendEmail({ to: client.clientEmail, subject: `Your SEO & AI-visibility report — ${periodLabel}`, text: summary });
        await prisma.report.update({ where: { id: report.id }, data: { emailedAt: new Date() } });
        emailed = true;
      }

      await prisma.client.update({ where: { id: client.id }, data: { lastReportAt: new Date() } });
      results.push({ client: client.name, reportId: report.id, emailed });
    } catch (e) {
      results.push({ client: client.name, error: e.message });
    }
  }

  res.status(200).json({ processed: results.length, results });
}
