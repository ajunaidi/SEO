function endpointFor(model) {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(
    process.env.GEMINI_API_KEY
  )}`;
}

export async function callGeminiJSON(prompt, system) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const res = await fetch(endpointFor(model), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: (system ? system + '\n\n' : '') + prompt }] }],
    }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || 'Gemini API error');
  let text = json.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '{}';
  text = text.replace(/```json|```/g, '').trim();
  return JSON.parse(text);
}

export async function callGeminiText(prompt) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const res = await fetch(endpointFor(model), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || 'Gemini API error');
  return json.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
}

export async function callGeminiGrounded(prompt) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const res = await fetch(endpointFor(model), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
    }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || 'Gemini API error');
  const cand = json.candidates?.[0];
  const text = cand?.content?.parts?.map((p) => p.text).join('') || '';
  const chunks = cand?.groundingMetadata?.groundingChunks || [];
  const seen = new Set();
  const sources = [];
  chunks.forEach((c) => {
    if (c.web?.uri && !seen.has(c.web.uri)) {
      seen.add(c.web.uri);
      sources.push({ uri: c.web.uri, title: c.web.title || c.web.uri });
    }
  });
  return { text, sources };
}

export function visibilitySystemPrompt() {
  return `You are a GEO (Generative Engine Optimization) and AI-search-visibility analyst. Respond ONLY with raw JSON, no markdown fences, matching exactly:
{"mentionLikelihood":"low|medium|high","simulatedAnswer":"2-3 sentence first-person simulation of how an AI assistant like ChatGPT or Perplexity would answer a user asking about the target keyword, and whether it would reference this brand/page — be honest if signals are weak","recommendations":[{"priority":"high|medium|low","title":"short action title","detail":"1-2 sentence concrete instruction"}]}
Give 4 to 6 recommendations, ordered by priority, specific to the actual gaps given.`;
}

export function visibilityPrompt(data, brand, keyword) {
  return `Brand/client: ${brand || '(not provided)'}
Target keyword/question: ${keyword || '(not provided)'}
Page title: ${data.title || '(missing)'}
Meta description: ${data.metaDesc || '(missing)'}
Word count: ${data.wordCount}
Axis scores (0-100): ${data.axes.map((a) => a.label + ': ' + a.value).join(', ')}
SEO score: ${data.seoScore}, GEO score: ${data.geoScore}
Technical check failures/warnings: ${data.checks.filter((c) => c.status !== 'pass').map((c) => c.title).join('; ') || 'none'}
GEO check failures/warnings: ${data.geoChecks.filter((c) => c.status !== 'pass').map((c) => c.title).join('; ') || 'none'}
Extracted visible text (truncated): ${data.excerpt}`;
}
