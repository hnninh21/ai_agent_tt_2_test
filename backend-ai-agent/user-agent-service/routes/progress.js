const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const { getProgress, updateProgress, analyzeProgress } = require('../controllers/progressController');

// Route /analyze/:subjectId phải đứng trước /:subjectId để tránh xung đột
router.post('/analyze/:subjectId', auth, analyzeProgress);
router.get('/:subjectId', auth, getProgress);
router.post('/:subjectId', auth, updateProgress);

module.exports = router;