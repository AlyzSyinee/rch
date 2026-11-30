// api/rch.js
// Tugas: terima { url, reaction } dari frontend,
// tempelin API_KEY dari Env, forward ke NexaDev lewat Worker
// Frontend TIDAK PERNAH tau API_KEY & URL NexaDev

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed, pakai POST' });
  }

  // 👇 INI DIA - process.env.API_KEY ADA DI SINI, DI SERVER
  const API_KEY = process.env.API_KEY;
  if (!API_KEY) {
    return res.status(500).json({
      author: 'NexaDev',
      error: 'API_KEY belum di-set di Vercel Env',
      hint: 'Set API_KEY di Vercel > Settings > Environment Variables lalu Redeploy'
    });
  }

  const { url, reaction } = req.body || {};

  if (!url || !url.includes('whatsapp.com/channel')) {
    return res.status(400).json({ error: 'URL Channel WhatsApp tidak valid' });
  }
  if (!reaction) {
    return res.status(400).json({ error: 'Reaction kosong' });
  }

  // ===== EMOJI BEBAS, PISAH KOMA =====
  // Input dari frontend bisa: "🗿", "🗿,🤤,🥰,🤍", "💀,😂,🔥"
  // Bersihin: buang spasi, buang koma kosong, buang duplikat, join koma lagi
  // "🗿, 🤤 ,🥰,,🤍" -> "🗿,🤤,🥰,🤍"
  const cleanReaction = String(reaction)
    .split(',') // pisah koma
    .map(s => s.trim()) // buang spasi
    .filter(Boolean) // buang kosong
    .filter((v, i, a) => a.indexOf(v) === i) // buang duplikat
    .join(','); // gabung lagi pakai koma, tanpa spasi

  if (!cleanReaction) {
    return res.status(400).json({ error: 'Reaction kosong setelah dibersihkan' });
  }

  // ===== BANGUN URL NEXA DI SERVER =====
  // GET https://api.nexadev.my.id/api/rch?key=&url=...&reaction=...
  // Contoh: reaction=🗿,🤤,🥰,🤍 -> encode jadi %F0%9F%97%BF%2C%F0%9F%A4%A4%2C...
  // %2C itu = koma
  const nexaUrl =
    'https://api.nexadev.my.id/api/rch' +
    '?key=' + encodeURIComponent(API_KEY) +
    '&url=' + encodeURIComponent(url) +
    '&reaction=' + encodeURIComponent(cleanReaction);

  // ===== LEWAT WORKER LU =====
  const WORKER = 'https://proxy.alyzsaderz.workers.dev/?url=';
  const workerUrl = WORKER + encodeURIComponent(nexaUrl);

  const startTime = Date.now();

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 55000);

    const response = await fetch(workerUrl, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'ALYZ-REACTION/1.0'
      }
    });

    clearTimeout(timeout);
    const text = await response.text();

    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      return res.status(502).json({
        author: 'NexaDev',
        url: url,
        reaction: cleanReaction,
        response_time: Date.now() - startTime + 'ms',
        error: 'Respon NexaDev bukan JSON',
        raw: text.slice(0, 1000)
      });
    }

    // Forward apa adanya ke frontend, biar tampil FULL
    return res.status(200).json(json);

  } catch (e) {
    const isTimeout = e.name === 'AbortError';
    return res.status(504).json({
      author: 'NexaDev',
      url: url,
      reaction: cleanReaction,
      response_time: Date.now() - startTime + 'ms',
      limit_deducted: 0,
      limit_remaining: null,
      result: {
        success: false,
        message: isTimeout
          ? 'error: Operation timed out after 55000 milliseconds'
          : 'error: ' + (e.message || 'Fetch gagal'),
        task: {
          status: 'Failed',
          saluranURL: url,
          reaction: cleanReaction
        }
      }
    });
  }
}