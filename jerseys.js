import { kv } from '@vercel/kv';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    if (req.method === 'GET') {
      const numbers = await kv.smembers('claimed_numbers') || [];
      const jerseys = await kv.hgetall('jerseys') || {};
      return res.status(200).json({ numbers, jerseys });
    }

    if (req.method === 'POST') {
      const { number, name, jerseyName, cls, size, uid } = req.body;

      // 1. Try to claim the number atomically
      const isFree = await kv.sadd('claimed_numbers', number);
      if (isFree === 0) {
        return res.status(409).json({ error: 'TAKEN' });
      }

      // 2. Check if student already registered (Name + Class)
      const crypto = await import('crypto');
      const key = crypto.createHash('sha256').update(`${name.toUpperCase()}|${cls.toUpperCase()}`).digest('hex');
      
      const existing = await kv.hget('students', key);
      if (existing) {
        await kv.srem('claimed_numbers', number); // rollback
        return res.status(409).json({ error: 'DUP' });
      }

      // 3. Save data
      await kv.hset('jerseys', { [number]: JSON.stringify({ name, jerseyName, cls, size, uid, key }) });
      await kv.hset('students', { [key]: JSON.stringify({ number, uid }) });

      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Server error' });
  }
}