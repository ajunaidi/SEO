import prisma from '../../../../../lib/db';
import { getUserFromReq } from '../../../../../lib/auth';
import { callGeminiGrounded } from '../../../../../lib/gemini';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const { id } = req.query;
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client || client.agencyId !== user.id) return res.status(404).json({ error: 'Client not found.' });

  const { seedTopic } = req.body || {};
  const topic = seedTopic || client.name;

  const prompt = `Search the web to understand current search demand around: "${topic}", relevant to the website ${client.websiteUrl}. Then return ONLY raw JSON (no markdown fences) in this shape:
{"keywords":[{"keyword":"...","reason":"one sentence on search intent and why it's worth targeting"}]}
Give 8-12 realistic, specific keyword/phrase opportunities (mix of short and long-tail), not generic single words.`;

  try {
    const result = await callGeminiGrounded(prompt);
    let text = result.text.replace(/```json|```/g, '').trim();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      // model may have wrapped JSON in prose despite instructions; try to extract
      const match = text.match(/\{[\s\S]*\}/);
      parsed = match ? JSON.parse(match[0]) : { keywords: [] };
    }
    const created = await prisma.$transaction(
      (parsed.keywords || []).map((k) =>
        prisma.keywordSuggestion.create({ data: { clientId: id, keyword: k.keyword, reason: k.reason || '' } })
      )
    );
    res.status(200).json({ created: created.length });
  } catch (e) {
    res.status(500).json({ error: 'Keyword research failed: ' + e.message });
  }
}
