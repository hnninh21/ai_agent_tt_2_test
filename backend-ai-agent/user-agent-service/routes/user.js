const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const { getProfile, updateProfile, getAdminStats, recordLogin } = require('../controllers/userController');

router.get('/profile', auth, getProfile);
router.put('/profile', auth, updateProfile);
router.post('/record-login', auth, recordLogin);
router.get('/admin/stats', auth, (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Chỉ admin có quyền truy cập' });
  }
  next();
}, getAdminStats);

module.exports = router;