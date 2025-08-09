const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const upload = require('../middleware/fileUpload');
const {
  generateExercise,
  getExercises,
  submitExercise,
  submitReattempt,
  getSubmissions,
  getResults,
} = require('../controllers/exerciseController');

// Route cụ thể trước route params
router.get('/submissions', auth, getSubmissions);
router.get('/results', auth, getResults);

router.post('/generate', auth, generateExercise);
router.get('/:subjectId/:chapterId?', auth, getExercises);
router.post('/submit', auth, upload.single('file'), submitExercise);
router.post('/submit-reattempt', auth, upload.single('file'), submitReattempt);

module.exports = router;