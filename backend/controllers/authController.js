const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { sendEmail, hasSmtpConfig } = require('../utils/mailer');
const { revokeToken } = require('../middleware/authMiddleware');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NEPALI_PHONE_RE = /^9[678]\d{8}$/;

function isStrongPassword(pw) {
  return typeof pw === 'string' && pw.length >= 8 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
}

function generateRawAndHashedToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  return { rawToken, tokenHash };
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

function buildFrontendUrl(req, pageAndQuery) {
  const base = (process.env.FRONTEND_URL || `${req.protocol}://${req.get('host')}`).replace(
    /\/+$/,
    ''
  );
  return `${base}/${pageAndQuery}`;
}

function sanitizeUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isVerified: user.isVerified,
    vendor: user.vendor || null
  };
}

/* POST /api/auth/register */
async function register(req, res) {
  try {
    const { role = 'customer', fullName, email, password, vendor } = req.body || {};

    if (!['customer', 'vendor'].includes(role)) {
      return res.status(400).json({ message: 'Invalid account role selected.' });
    }

    if (!fullName || !String(fullName).trim()) {
      return res.status(400).json({ message: 'Full name is required.' });
    }

    const cleanEmail = String(email || '').toLowerCase().trim();
    if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ message: 'A valid email address is required.' });
    }

    if (!isStrongPassword(password)) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters and include at least one letter and one digit.'
      });
    }

    if (role === 'vendor') {
      if (
        !vendor ||
        !String(vendor.contactPerson || '').trim() ||
        !String(vendor.businessName || '').trim() ||
        !String(vendor.address || '').trim() ||
        !String(vendor.description || '').trim()
      ) {
        return res.status(400).json({ message: 'All vendor business details are required.' });
      }
      const cleanPhone = String(vendor.phone || '').replace(/[\s-]/g, '');
      if (!NEPALI_PHONE_RE.test(cleanPhone)) {
        return res.status(400).json({
          message: 'Please provide a valid 10-digit Nepali mobile number (e.g. 98XXXXXXXX).'
        });
      }
      vendor.phone = cleanPhone;
    }

    const existing = await db.findUserByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({ message: 'An account with this email address already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const createdUser = await db.createUser({
      fullName: String(fullName).trim(),
      email: cleanEmail,
      passwordHash,
      role,
      isVerified: false,
      vendor: role === 'vendor' ? vendor : null
    });

    const { rawToken, tokenHash } = generateRawAndHashedToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    await db.createAuthToken({
      userId: createdUser.id,
      tokenHash,
      type: 'verify_email',
      expiresAt
    });

    const verificationUrl = buildFrontendUrl(
      req,
      `verify-email?token=${encodeURIComponent(rawToken)}`
    );

    await sendEmail({
      to: createdUser.email,
      subject: 'Verify your Curate account',
      text: `Welcome to Curate, ${createdUser.fullName}! Verify your email here: ${verificationUrl}`,
      html: `<p>Welcome to Curate, <strong>${createdUser.fullName}</strong>!</p><p><a href="${verificationUrl}">Click here to verify your email address</a>.</p>`
    });

    const responsePayload = {
      message:
        role === 'vendor'
          ? 'Vendor application created! Please verify your email address before logging in.'
          : 'Account created! Please verify your email address before logging in.',
      user: sanitizeUser(createdUser)
    };

    if (!hasSmtpConfig()) {
      responsePayload.verificationUrl = verificationUrl;
    }

    return res.status(201).json(responsePayload);
  } catch (err) {
    console.error('[Auth] Register error:', err);
    return res.status(500).json({ message: 'Server error while creating your account.' });
  }
}

/* GET /api/auth/verify-email?token=... */
async function verifyEmail(req, res) {
  try {
    const rawToken = String(req.query.token || '').trim();
    if (!rawToken) {
      return res.status(400).json({ message: 'Verification token is missing.' });
    }

    const userId = await db.consumeAuthToken({
      tokenHash: hashToken(rawToken),
      type: 'verify_email'
    });

    if (!userId) {
      return res.status(400).json({
        message: 'This verification link is invalid or has expired. Please request a new one.'
      });
    }

    await db.markUserVerified(userId);
    return res.json({ message: 'Your email address has been verified!' });
  } catch (err) {
    console.error('[Auth] Verify email error:', err);
    return res.status(500).json({ message: 'Server error during email verification.' });
  }
}

/* POST /api/auth/resend-verification */
async function resendVerification(req, res) {
  try {
    const cleanEmail = String((req.body && req.body.email) || '').toLowerCase().trim();
    if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }

    const user = await db.findUserByEmail(cleanEmail);
    if (!user) {
      return res.json({
        message: 'If that email is registered, a verification link has been sent.'
      });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'This account is already verified. Please log in.' });
    }

    const { rawToken, tokenHash } = generateRawAndHashedToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await db.createAuthToken({
      userId: user.id,
      tokenHash,
      type: 'verify_email',
      expiresAt
    });

    const verificationUrl = buildFrontendUrl(
      req,
      `verify-email?token=${encodeURIComponent(rawToken)}`
    );

    await sendEmail({
      to: user.email,
      subject: 'Verify your Curate account',
      text: `Verify your Curate email here: ${verificationUrl}`,
      html: `<p>Verify your Curate account: <a href="${verificationUrl}">Verify Email</a></p>`
    });

    const payload = { message: 'A fresh verification link has been generated.' };
    if (!hasSmtpConfig()) {
      payload.verificationUrl = verificationUrl;
    }
    return res.json(payload);
  } catch (err) {
    console.error('[Auth] Resend verification error:', err);
    return res.status(500).json({ message: 'Server error while resending verification link.' });
  }
}

/* POST /api/auth/login */
async function login(req, res) {
  try {
    const cleanEmail = String((req.body && req.body.email) || '').toLowerCase().trim();
    const password = String((req.body && req.body.password) || '');

    if (!cleanEmail || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await db.findUserByEmail(cleanEmail);
    if (!user) {
      return res.status(401).json({ message: 'Invalid email address or password.' });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({ message: 'Invalid email address or password.' });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        message: 'Please verify your email address before logging in.',
        needsVerification: true
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role
      },
      process.env.JWT_SECRET || 'curate_dev_secret',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.json({
      message: 'Logged in successfully.',
      token,
      user: sanitizeUser(user)
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    return res.status(500).json({ message: 'Server error during login.' });
  }
}

/* POST /api/auth/logout */
async function logout(req, res) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    revokeToken(authHeader.slice(7).trim());
  }
  return res.json({ message: 'Logged out successfully.' });
}

/* POST /api/auth/forgot-password */
async function forgotPassword(req, res) {
  try {
    const cleanEmail = String((req.body && req.body.email) || '').toLowerCase().trim();
    if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const genericMessage =
      'If an account exists for that email address, a password reset link has been sent.';
    const user = await db.findUserByEmail(cleanEmail);
    if (!user) {
      return res.json({ message: genericMessage });
    }

    const { rawToken, tokenHash } = generateRawAndHashedToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await db.createAuthToken({
      userId: user.id,
      tokenHash,
      type: 'reset_password',
      expiresAt
    });

    const resetUrl = buildFrontendUrl(
      req,
      `reset-password?token=${encodeURIComponent(rawToken)}`
    );

    await sendEmail({
      to: user.email,
      subject: 'Reset your Curate password',
      text: `Reset your Curate password using this link (valid for 1 hour): ${resetUrl}`,
      html: `<p>You requested a password reset on Curate.</p><p><a href="${resetUrl}">Set a new password</a> (valid for 1 hour).</p>`
    });

    const payload = { message: genericMessage };
    if (!hasSmtpConfig()) {
      payload.resetUrl = resetUrl;
    }
    return res.json(payload);
  } catch (err) {
    console.error('[Auth] Forgot password error:', err);
    return res.status(500).json({ message: 'Server error while requesting password reset.' });
  }
}

/* POST /api/auth/reset-password */
async function resetPassword(req, res) {
  try {
    const { token, password } = req.body || {};
    if (!token) {
      return res.status(400).json({ message: 'Password reset token is missing.' });
    }
    if (!isStrongPassword(password)) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters and include at least one letter and one digit.'
      });
    }

    const userId = await db.consumeAuthToken({
      tokenHash: hashToken(token),
      type: 'reset_password'
    });

    if (!userId) {
      return res.status(400).json({
        message: 'This password reset link is invalid or has expired. Please request a new link.'
      });
    }

    const newHash = await bcrypt.hash(password, 10);
    await db.updateUserPassword(userId, newHash);
    // Resetting password via emailed link also confirms ownership of the email
    await db.markUserVerified(userId);

    return res.json({ message: 'Your password has been updated successfully.' });
  } catch (err) {
    console.error('[Auth] Reset password error:', err);
    return res.status(500).json({ message: 'Server error while resetting password.' });
  }
}

/* GET /api/auth/me */
async function getCurrentUser(req, res) {
  try {
    const user = await db.findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User account not found.' });
    }
    return res.json({ user: sanitizeUser(user) });
  } catch (err) {
    console.error('[Auth] Get current user error:', err);
    return res.status(500).json({ message: 'Server error while loading user profile.' });
  }
}

module.exports = {
  register,
  verifyEmail,
  resendVerification,
  login,
  logout,
  forgotPassword,
  resetPassword,
  getCurrentUser
};
