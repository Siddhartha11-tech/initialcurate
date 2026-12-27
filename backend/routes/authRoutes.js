const express = require('express');
const authController = require('../controllers/authController');
const { authenticateJWT, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/register', authController.register);
router.get('/verify-email', authController.verifyEmail);
router.post('/resend-verification', authController.resendVerification);
router.post('/login', authController.login);
router.post('/logout', authController.logout);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);

router.get('/me', authenticateJWT, authController.getCurrentUser);
router.get('/admin-only', authenticateJWT, authorizeRoles('admin'), (req, res) => {
  res.json({ ok: true, user: req.user });
});

module.exports = router;
