import prisma from '../../../lib/db';
import { getUserFromReq } from '../../../lib/auth';
import { limitsFor } from '../../../lib/plans';
import { analyzeHtml } from '../../../lib/analyze';
import { callGeminiJSON, visibilityPrompt, visibilitySystemPrompt } from '../../../lib/gemini';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const limits = limitsFor(user.plan);
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  const usedThisMonth = await prisma.audit.count({ where: { userId: user.id, createdAt: { gte: startOfMonth } } });
  if (usedThisMonth >= limits.auditsPerMonth) {
    return res.status(402).json({ error: `You've used all ${limits.auditsPerMonth} audits on the ${limits.label} plan this month. Upgrade to run more.` });
  }

  const { url, html: pastedHtml, brand, keyword, clientId } = req.body || {};
  let pageUrl = (url || '').trim();
  if (pageUrl && !/^https?:\/\//i.test(pageUrl)) pageUrl = 'https://' + pageUrl;

  let html = pastedHtml;
  if (!html) {
    if (!pageUrl) return res.status(400).json({ error: 'Provide a URL or paste HTML.' });
    try {
      const r = await fetch(pageUrl, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SignalAuditBot/1.0)' } });
      html = await r.text();
    } catch (e) {
      return res.status(400).json({ error: 'Could not fetch that URL from the server: ' + e.message });
    }
  }

  let data;
  try {
    data = analyzeHtml(html, pageUrl || 'https://example.com');
  } catch (e) {
    return res.status(400).json({ error: 'Could not parse that page: ' + e.message });
  }
  data.brand = brand || '';
  data.keyword = keyword || '';
  data.pageUrl = pageUrl || '';

  let ai = { mentionLikelihood: 'unknown', simulatedAnswer: '', recommendations: [] };
  try {
    ai = await callGeminiJSON(visibilityPrompt(data, brand, keyword), visibilitySystemPrompt());
  } catch (e) {
    ai.simulatedAnswer = 'AI visibility analysis unavailable right now (' + e.message + ').';
  }
  data.ai = ai;

  let validClientId = null;
  if (clientId) {
    const c = await prisma.client.findUnique({ where: { id: clientId } });
    if (c && c.agencyId === user.id) validClientId = c.id;
  }

  const audit = await prisma.audit.create({
    data: {
      userId: user.id,
      clientId: validClientId,
      url: pageUrl || '',
      brand: brand || '',
      keyword: keyword || '',
      seoScore: data.seoScore,
      geoScore: data.geoScore,
      dataJson: JSON.stringify(data),
    },
  });

  res.status(200).json({ id: audit.id, ...data });
}
