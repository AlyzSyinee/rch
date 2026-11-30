// api/config.js
// Tugas: kasih USERNAME_APP & PASSWORD_APP ke frontend buat login
// GAK NGASIH API_KEY ke frontend

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const username = process.env.USERNAME_APP;
  const password = process.env.PASSWORD_APP;

  if (!username || !password) {
    return res.status(500).json({
      error: 'Env belum lengkap',
      missing: {
        USERNAME_APP: !username,
        PASSWORD_APP: !password
      },
      hint: 'Set di Vercel > Settings > Environment Variables'
    });
  }

  return res.status(200).json({
    username: username,
    password: password
  });
}