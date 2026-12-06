const crypto = require('crypto');

// 1. Validasi API Key (return true/false)
function cekApiKey(req) {
  const key = req.headers['x-api-key'];
  const asli = process.env.API_KEY;
  if (!key || !asli) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(asli);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// 2. Hash password -> "salt:hash"
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifikasiPassword(passwordInput, passwordHashTersimpan) {
  if (!passwordHashTersimpan || !passwordHashTersimpan.includes(':')) return false;
  const [salt, hash] = passwordHashTersimpan.split(':');
  const hashInput = crypto.scryptSync(passwordInput, salt, 64);
  const hashAsli = Buffer.from(hash, 'hex');
  if (hashInput.length !== hashAsli.length) return false;
  return crypto.timingSafeEqual(hashInput, hashAsli);
}

// 3. Buat signed token (berlaku 1 jam)
function buatToken(user) {
  const payload = {
    id: user.id,
    username: user.username,
    nama: user.nama,
    role: user.role,
    exp: Date.now() + (60 * 60 * 1000)
  };
  const payloadBase64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', process.env.TOKEN_SECRET)
    .update(payloadBase64)
    .digest('base64url');
  return `${payloadBase64}.${signature}`;
}

// 4. Verifikasi token -> return payload kalau valid, null kalau tidak
function verifikasiToken(req) {
  const auth = req.headers['authorization'];
  if (!auth || !auth.startsWith('Bearer ')) return null;

  const bagian = auth.slice(7).trim().split('.');
  if (bagian.length !== 2) return null;
  const [payloadBase64, signature] = bagian;

  const signatureBenar = crypto
    .createHmac('sha256', process.env.TOKEN_SECRET)
    .update(payloadBase64)
    .digest('base64url');

  const a = Buffer.from(signature);
  const b = Buffer.from(signatureBenar);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!payload.exp || Date.now() > payload.exp) return null;
  return payload;
}

// 5. Cek role -> true (boleh) / false (403)
// graphqlQuery hanya diisi untuk POST /graphql (isi body.query)
function cekRole(user, method, pathname, graphqlQuery = '') {
  if (user.role === 'admin') return true;

  if (user.role === 'mahasiswa') {
    const pathBacaOK = ['/v1/buku', '/v2/buku', '/v2/peminjaman'];
    const cocok = (p) => pathname === p || pathname.startsWith(p + '/');

    if (method === 'GET' && pathBacaOK.some(cocok)) return true;
    if (method === 'POST' && pathname === '/v2/peminjaman') return true;
    if (method === 'POST' && pathname === '/graphql') {
      return !/\bmutation\b/i.test(graphqlQuery); // query boleh, mutation tidak
    }
  }
  return false;
}

module.exports = {
  cekApiKey, hashPassword, verifikasiPassword,
  buatToken, verifikasiToken, cekRole
};