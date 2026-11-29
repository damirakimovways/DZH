module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ ok: false, error: 'Missing token' });
    }

    const userRes = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, {
      headers: {
        Authorization: authHeader,
        apikey: process.env.SUPABASE_ANON_KEY
      }
    });

    if (!userRes.ok) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const gasUrl = (process.env.GAS_URL || '').trim();
    const gasSecret = (process.env.GAS_SECRET || '').trim();

    if (!gasUrl || !gasSecret) {
      return res.status(500).json({ ok: false, error: 'Нет GAS_URL или GAS_SECRET в Vercel' });
    }

    if (!gasUrl.includes('/macros/s/') || !gasUrl.endsWith('/exec')) {
      return res.status(500).json({
        ok: false,
        error: `Неверная ссылка GAS_URL (${gasUrl.slice(0, 45)}...). Нужна ссылка .../macros/s/.../exec`
      });
    }

    if (body.action === 'getFile' && body.fileId) {
      const url = `${gasUrl}?action=getFile&fileId=${encodeURIComponent(body.fileId)}&secret=${encodeURIComponent(gasSecret)}`;
      const gasRes = await fetch(url);
      const text = await gasRes.text();
      try {
        return res.status(200).json(JSON.parse(text));
      } catch {
        const clean = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
        return res.status(500).json({ ok: false, error: `Google GET (${gasRes.status}): ${clean}` });
      }
    }

    const gasRes = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...body, secret: gasSecret })
    });

    const text = await gasRes.text();
    try {
      return res.status(200).json(JSON.parse(text));
    } catch {
      const clean = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
      return res.status(500).json({ ok: false, error: `Google POST (${gasRes.status}): ${clean}` });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Server error' });
  }
};
