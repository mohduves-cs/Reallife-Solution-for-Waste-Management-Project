const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { User } = require('./models');

const COOKIE_NAME = 'sw_token';
const isProd = () => process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

function getJwtSecret() {
  const s = process.env.JWT_SECRET && process.env.JWT_SECRET.trim();
  if (s && s.length >= 16) return s;
  return crypto.createHash('sha256').update(process.env.MONGODB_URI || 'swachh-acropolis-local-dev-secret').digest('hex');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(String(password), salt, 64).toString('hex')}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  return keyBuf.length === derivedBuf.length && crypto.timingSafeEqual(keyBuf, derivedBuf);
}

const signToken = (user) =>
  jwt.sign({ sub: String(user._id), username: user.username, role: user.role }, getJwtSecret(), { expiresIn: '7d' });

const cookieOpts = () => ({ httpOnly: true, sameSite: 'lax', secure: isProd(), path: '/' });
const setAuthCookie = (res, token) => res.cookie(COOKIE_NAME, token, { ...cookieOpts(), maxAge: 7 * 86400000 });
const clearAuthCookie = (res) => res.clearCookie(COOKIE_NAME, cookieOpts());

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: String(u._id),
    username: u.username,
    role: u.role,
    name: u.name,
    roll: u.roll || '',
    phone: u.phone || '',
    email: u.email,
    avatar: u.avatar || u.name.slice(0, 2).toUpperCase()
  };
}

async function resolveUserFromRequest(req) {
  let token = req.cookies?.[COOKIE_NAME];
  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.slice(7).trim();
  }
  if (!token) return null;
  try {
    const payload = jwt.verify(token, getJwtSecret());
    return sanitizeUser(await User.findById(payload.sub).select('-passwordHash').lean());
  } catch {
    return null;
  }
}

async function requireAuth(req, res, next) {
  const user = await resolveUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Authentication required. Please log in.' });
  req.user = user;
  next();
}

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Authentication required.' });
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: `Access denied. Required role: ${roles.join(' or ')}.` });
  next();
};

module.exports = {
  COOKIE_NAME, hashPassword, verifyPassword, signToken,
  setAuthCookie, clearAuthCookie, sanitizeUser, resolveUserFromRequest, requireAuth, requireRole
};
