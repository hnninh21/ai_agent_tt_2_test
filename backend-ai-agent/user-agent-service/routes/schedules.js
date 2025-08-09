const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const {
  createSchedule,
  getSchedules,
  getSubjectsFromSchedule,
  updateSchedule,
  deleteSchedule
} = require('../controllers/scheduleController');

router.post('/', auth, createSchedule);
router.get('/', auth, getSchedules);
router.get('/subjects', auth, getSubjectsFromSchedule);
router.put('/:id', auth, updateSchedule); // API mới để sửa lịch
router.delete('/:id', auth, deleteSchedule); // API mới để xóa lịch

module.exports = router;