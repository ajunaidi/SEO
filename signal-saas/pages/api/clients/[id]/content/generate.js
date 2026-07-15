import prisma from '../../../../../lib/db';
import { getUserFromReq } from '../../../../../lib/auth';
import { callGeminiJSON } from '../../../../../lib/gemini';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const { id } = req.query;
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client || client.agencyId !== user.id) return res.status(404).json({ error: 'Client not found.' });

  const { keywordId } = req.body || {};
  const kw = await prisma.keywordSuggestion.findUnique({ where: { id: keywordId } });
  if (!kw || kw.clientId !== id) return res.status(404).json({ error: 'Keyword not found.' });
  if (kw.status !== 'approved') return res.status(400).json({ error: 'This keyword has not been approved by the client yet.' });

  const prompt = `Write a complete, publish-ready SEO + GEO optimized web page article targeting the keyword "${kw.keyword}" for the website ${client.websiteUrl} (business: ${client.name}). Return ONLY raw JSON (no markdown fences):
{"title":"SEO title, 50-60 chars","body":"the full article in clean HTML (h2/h3 subheadings, short paragraphs, at least one list), 600-900 words, naturally including the keyword, written to be genuinely useful and also citable by AI answer engines (include concrete facts/specifics, a short FAQ section with 2-3 Q&As near the end)"}`;

  try {
    const result = await callGeminiJSON(prompt);
    const piece = await prisma.contentPiece.create({
      data: { clientId: id, keyword: kw.keyword, title: result.title, body: result.body, status: 'draft' },
    });
    res.status(200).json({ content: piece });
  } catch (e) {
    res.status(500).json({ error: 'Content generation failed: ' + e.message });
  }
}
