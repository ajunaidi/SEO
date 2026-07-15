import prisma from '../../../lib/db';
import { getUserFromReq } from '../../../lib/auth';
import { limitsFor } from '../../../lib/plans';
import { callGeminiJSON } from '../../../lib/gemini';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const limits = limitsFor(user.plan);
  if (!limits.fixes) return res.status(403).json({ error: 'On-page fixes are a Pro/Agency feature. Please upgrade.' });

  const { auditId } = req.body || {};
  const audit = await prisma.audit.findUnique({ where: { id: auditId } });
  if (!audit || audit.userId !== user.id) return res.status(404).json({ error: 'Audit not found.' });
  const d = JSON.parse(audit.dataJson);

  const prompt = `You are an on-page SEO + GEO copywriter. Based on the data below, return ONLY raw JSON (no markdown fences) in this exact shape:
{"title":"improved title tag, 50-60 chars","metaDescription":"improved meta description, 140-160 chars","h1Suggestion":"improved H1 text","jsonLdFaq":"a complete valid JSON-LD <script> block as a string implementing FAQPage schema with 3 relevant Q&As for this page's topic","altTextSuggestions":["3-5 descriptive alt text examples suited to images likely on this kind of page"],"thinContentParagraph":"if word count is low, write one strong 80-120 word paragraph adding genuinely useful, specific info about the topic and keyword — otherwise return an empty string"}

Brand: ${d.brand || '(not provided)'}
Target keyword: ${d.keyword || '(not provided)'}
Page URL: ${d.pageUrl}
Current title: ${d.title || '(missing)'}
Current meta description: ${d.metaDesc || '(missing)'}
Word count: ${d.wordCount}
Weak areas: ${d.checks.filter((c) => c.status !== 'pass').map((c) => c.title).join('; ')}
GEO weak areas: ${d.geoChecks.filter((c) => c.status !== 'pass').map((c) => c.title).join('; ')}
Page excerpt: ${(d.excerpt || '').slice(0, 1500)}`;

  try {
    const fixes = await callGeminiJSON(prompt);
    res.status(200).json({ fixes });
  } catch (e) {
    res.status(500).json({ error: 'Gemini call failed: ' + e.message });
  }
}
