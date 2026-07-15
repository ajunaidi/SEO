export function emailConfigured() {
  return !!process.env.RESEND_API_KEY;
}

export async function sendEmail({ to, subject, text }) {
  if (!emailConfigured()) return { skipped: true };
  const from = process.env.RESEND_FROM_EMAIL || 'reports@yourdomain.com';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to, subject, text }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error('Email send failed: ' + errText.slice(0, 300));
  }
  return res.json();
}
