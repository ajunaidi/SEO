import * as cheerio from 'cheerio';

export function analyzeHtml(html, pageUrl) {
  const $ = cheerio.load(html);
  let host = '';
  try {
    host = new URL(pageUrl).hostname.replace('www.', '');
  } catch (e) {}

  const title = ($('title').first().text() || '').trim();
  const metaDesc = $('meta[name="description" i]').attr('content') || '';
  const h1s = $('h1');
  const h2s = $('h2');
  const imgs = $('img').toArray();
  const imgsMissingAlt = imgs.filter((i) => !$(i).attr('alt') || $(i).attr('alt').trim() === '');
  const canonical = $('link[rel="canonical" i]').attr('href');
  const viewport = $('meta[name="viewport" i]').attr('content');
  const ogTags = $('meta[property^="og:"]').toArray();
  const twitterTags = $('meta[name^="twitter:"]').toArray();
  const jsonLdNodes = $('script[type="application/ld+json"]').toArray();
  const jsonLdText = jsonLdNodes.map((n) => $(n).text()).join(' ');
  const hasFaqSchema = /FAQPage|HowTo/i.test(jsonLdText);
  const bodyText = ($('body').text() || '').replace(/\s+/g, ' ').trim();
  const wordCount = bodyText ? bodyText.split(' ').length : 0;
  const isHttps = /^https:\/\//i.test(pageUrl);
  const authorMeta = $('meta[name="author" i]').attr('content');
  const dateMeta = $('meta[property="article:published_time" i]').attr('content') || $('time[datetime]').attr('datetime');
  const lazyImgs = imgs.filter((i) => $(i).attr('loading') === 'lazy');

  const anchors = $('a[href]').toArray();
  let internal = 0,
    external = 0;
  anchors.forEach((a) => {
    const href = $(a).attr('href') || '';
    if (/^https?:\/\//i.test(href)) {
      if (host && href.includes(host)) internal++;
      else external++;
    } else if (href.startsWith('/') || href.startsWith('#') || !href.includes('://')) {
      internal++;
    }
  });

  const statMatches = bodyText.match(/\b\d+(\.\d+)?%|\b(19|20)\d{2}\b|\$\d+/g) || [];
  const faqHeadingCount = $('h2,h3')
    .toArray()
    .filter((h) => /^(what|how|why|when|is|are|can|does|do)\b/i.test($(h).text().trim())).length;

  const checks = [];
  const push = (status, title, detail) => checks.push({ status, title, detail });

  push(
    title.length >= 15 && title.length <= 60 ? 'pass' : title ? 'warn' : 'fail',
    'Title tag',
    title ? `"${title}" — ${title.length} characters` : 'Missing entirely'
  );
  push(
    metaDesc.length >= 50 && metaDesc.length <= 160 ? 'pass' : metaDesc ? 'warn' : 'fail',
    'Meta description',
    metaDesc ? `${metaDesc.length} characters` : 'Missing entirely'
  );
  push(h1s.length === 1 ? 'pass' : h1s.length > 1 ? 'warn' : 'fail', 'H1 heading', `${h1s.length} found — should be exactly 1`);
  push(h2s.length >= 2 ? 'pass' : 'warn', 'Content structure', `${h2s.length} H2 subheadings found`);
  push(
    imgs.length === 0 ? 'warn' : imgsMissingAlt.length === 0 ? 'pass' : imgsMissingAlt.length < imgs.length ? 'warn' : 'fail',
    'Image alt text',
    `${imgs.length - imgsMissingAlt.length}/${imgs.length} images have alt text`
  );
  push(canonical ? 'pass' : 'warn', 'Canonical tag', canonical || 'Not set');
  push(viewport ? 'pass' : 'fail', 'Mobile viewport tag', viewport ? 'Present' : 'Missing — page may not be mobile-friendly');
  push(isHttps ? 'pass' : 'fail', 'HTTPS', isHttps ? 'Served over HTTPS' : 'Not using HTTPS');
  push(wordCount >= 300 ? 'pass' : 'warn', 'Content depth', `${wordCount} words of visible text`);
  push((ogTags.length + twitterTags.length) >= 3 ? 'pass' : 'warn', 'Social share tags', `${ogTags.length} Open Graph + ${twitterTags.length} Twitter tags`);
  push(internal > 0 ? 'pass' : 'warn', 'Internal links', `${internal} internal, ${external} external links found`);

  const geoChecks = [];
  const gpush = (status, title, detail) => geoChecks.push({ status, title, detail });
  gpush(jsonLdNodes.length > 0 ? 'pass' : 'fail', 'Structured data (JSON-LD)', jsonLdNodes.length ? `${jsonLdNodes.length} block(s) found` : 'None found — AI engines lean heavily on schema');
  gpush(hasFaqSchema ? 'pass' : 'warn', 'FAQ / HowTo schema', hasFaqSchema ? 'Present' : 'Not detected');
  gpush(faqHeadingCount >= 1 ? 'pass' : 'warn', 'Question-style headings', `${faqHeadingCount} headings phrased as questions`);
  gpush(statMatches.length >= 3 ? 'pass' : 'warn', 'Citable facts & stats', `${statMatches.length} numbers/stats/years detected`);
  gpush(authorMeta ? 'pass' : 'warn', 'Author / byline signal', authorMeta ? 'Present' : 'No author meta tag');
  gpush(dateMeta ? 'pass' : 'warn', 'Published/updated date', dateMeta ? 'Present' : 'No visible publish date');

  const technicalSeo = Math.round(
    ((title ? 1 : 0) + (title.length >= 15 && title.length <= 60 ? 1 : 0) + (metaDesc ? 1 : 0) + (h1s.length === 1 ? 1 : 0) + (canonical ? 1 : 0) + (isHttps ? 1 : 0) + (viewport ? 1 : 0)) / 7 * 100
  );
  const contentQuality = Math.round(
    ((wordCount >= 300 ? 1 : 0) + (h2s.length >= 2 ? 1 : 0) + (imgs.length === 0 ? 0.7 : (imgs.length - imgsMissingAlt.length) / imgs.length) + (internal > 0 ? 1 : 0)) / 4 * 100
  );
  const structuredData = Math.round(((jsonLdNodes.length > 0 ? 1 : 0) + (hasFaqSchema ? 1 : 0) + ((ogTags.length + twitterTags.length) >= 3 ? 1 : 0)) / 3 * 100);
  const crawlMobile = Math.round(((viewport ? 1 : 0) + (lazyImgs.length > 0 || imgs.length === 0 ? 1 : 0) + (isHttps ? 1 : 0)) / 3 * 100);
  const aiCitability = Math.round(
    ((statMatches.length >= 3 ? 1 : 0) + (faqHeadingCount >= 1 ? 1 : 0) + (wordCount >= 600 ? 1 : wordCount >= 300 ? 0.5 : 0) + (hasFaqSchema ? 1 : 0)) / 4 * 100
  );
  const authoritySignals = Math.round(((authorMeta ? 1 : 0) + (dateMeta ? 1 : 0) + (external > 0 ? 1 : 0) + (isHttps ? 1 : 0)) / 4 * 100);

  const seoScore = Math.round((technicalSeo + contentQuality + structuredData * 0.5 + crawlMobile) / 3.5);
  const geoScore = Math.round((structuredData + aiCitability + authoritySignals) / 3);

  return {
    title,
    metaDesc,
    wordCount,
    host,
    checks,
    geoChecks,
    axes: [
      { label: 'Technical SEO', value: technicalSeo },
      { label: 'Content Quality', value: contentQuality },
      { label: 'Structured Data', value: structuredData },
      { label: 'Crawl & Mobile', value: crawlMobile },
      { label: 'AI Citability', value: aiCitability },
      { label: 'Authority Signals', value: authoritySignals },
    ],
    seoScore,
    geoScore,
    excerpt: bodyText.slice(0, 2800),
  };
}
