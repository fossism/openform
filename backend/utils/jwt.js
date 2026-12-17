const crypto = require('crypto');
const jwt = require('jsonwebtoken');

let devFallbackSecret;
let warnedMissingSecret = false;

function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) {
    return process.env.JWT_SECRET;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production');
  }

  if (!devFallbackSecret) {
    // Ephemeral fallback for local dev when .env is not configured
    devFallbackSecret = crypto.createHash('sha256').update('openform-local-dev-secret').digest('hex');
  }
  if (!warnedMissingSecret) {
    console.warn('⚠️ JWT_SECRET not set in .env; using local development fallback secret.');
    warnedMissingSecret = true;
  }
  return devFallbackSecret;
}

function generateToken(id, role) {
  return jwt.sign({ id, role }, getJwtSecret(), { expiresIn: '30d' });
}

function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

module.exports = {
  generateToken,
  verifyToken,
};
