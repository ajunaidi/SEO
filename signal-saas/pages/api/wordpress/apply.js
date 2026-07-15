import { getUserFromReq } from '../../../lib/auth';
import { limitsFor } from '../../../lib/plans';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });

  const limits = limitsFor(user.plan);
  if (!limits.fixes) return res.status(403).json({ error: 'WordPress auto-apply is a Pro/Agency feature. Please upgrade.' });

  const { siteUrl, slug, wpUser, wpAppPass, title, metaDescription } = req.body || {};
  if (!siteUrl || !slug || !wpUser || !wpAppPass) {
    return res.status(400).json({ error: 'Missing WordPress site URL, slug, username, or application password.' });
  }

  const base = siteUrl.replace(/\/$/, '');
  const auth = 'Basic ' + Buffer.from(`${wpUser}:${wpAppPass}`).toString('base64');

  let postId = null;
  let postType = 'posts';

  try {
    let r = await fetch(`${base}/wp-json/wp/v2/posts?slug=${encodeURIComponent(slug)}`, { headers: { Authorization: auth } });
    let arr = await r.json();
    if (Array.isArray(arr) && arr.length) {
      postId = arr[0].id;
      postType = 'posts';
    }
    if (!postId) {
      r = await fetch(`${base}/wp-json/wp/v2/pages?slug=${encodeURIComponent(slug)}`, { headers: { Authorization: auth } });
      arr = await r.json();
      if (Array.isArray(arr) && arr.length) {
        postId = arr[0].id;
        postType = 'pages';
      }
    }
  } catch (e) {
    return res.status(502).json({ error: 'Could not reach that WordPress site: ' + e.message });
  }

  if (!postId) {
    return res.status(404).json({ error: 'Could not find a post/page with that slug on the target site.' });
  }

  try {
    const r = await fetch(`${base}/wp-json/wp/v2/${postType}/${postId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: auth },
      body: JSON.stringify({
        title,
        meta: { description: metaDescription, _yoast_wpseo_metadesc: metaDescription, rank_math_description: metaDescription },
      }),
    });
    if (!r.ok) {
      const errText = await r.text();
      return res.status(502).json({ error: 'WordPress rejected the update: ' + errText.slice(0, 300) });
    }
    res.status(200).json({
      ok: true,
      note: 'Title updated on WordPress. Meta description was sent, but whether it takes effect depends on your SEO plugin exposing that field — verify on the live page.',
    });
  } catch (e) {
    res.status(502).json({ error: 'Update failed: ' + e.message });
  }
}
