const webpush = require('web-push');

module.exports = async function handler(req, res) {
  const publicKey = process.env.VAPID_PUBLIC_KEY || '';
  const privateKey = process.env.VAPID_PRIVATE_KEY || '';
  const subject = process.env.VAPID_SUBJECT || 'mailto:damirakimovm@gmail.com';

  if (!publicKey || !privateKey) {
    return res.status(500).json({ ok: false, error: 'VAPID keys not configured' });
  }

  if (req.method === 'GET') {
    return res.status(200).json({ ok: true, publicKey });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const subscriptions = Array.isArray(body.subscriptions) ? body.subscriptions : [];
    const payload = JSON.stringify({
      title: body.title || 'You&Me',
      body: body.body || '',
      url: body.url || '/',
      tag: body.tag || 'youme-notify'
    });

    const expiredEndpoints = [];
    let sent = 0;

    await Promise.all(
      subscriptions.map(async (sub) => {
        if (!sub || !sub.endpoint) return;
        try {
          await webpush.sendNotification(sub, payload);
          sent += 1;
        } catch (err) {
          if (err && (err.statusCode === 404 || err.statusCode === 410)) {
            expiredEndpoints.push(sub.endpoint);
          }
        }
      })
    );

    return res.status(200).json({ ok: true, sent, expiredEndpoints });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Push failed' });
  }
};
