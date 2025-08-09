const StudyGoal = require('../models/StudyGoal');
const Schedule = require('../models/Schedule');
const axios = require('axios');

const GATEWAY_URL = 'http://api-agent-gateway:8000';

exports.createGoal = async (req, res) => {
  try {
    const { subject, goalDescription, priority, deadline, selectedChapters = [] } = req.body;
    const userId = req.user.userId;

    // Kiểm tra dữ liệu đầu vào
    if (!subject || !goalDescription || !deadline) {
      return res.status(400).json({ error: 'Thiếu các trường bắt buộc: subject, goalDescription, deadline' });
    }
    if (!['high', 'medium', 'low'].includes(priority)) {
      return res.status(400).json({ error: 'Priority phải là high, medium hoặc low' });
    }
    if (isNaN(new Date(deadline))) {
      return res.status(400).json({ error: 'Định dạng deadline không hợp lệ' });
    }
    // Kiểm tra selectedChapters là mảng các chuỗi
    if (!Array.isArray(selectedChapters) || selectedChapters.some(id => typeof id !== 'string')) {
      return res.status(400).json({ error: 'selectedChapters phải là mảng các chuỗi ID hợp lệ' });
    }

    const goal = await StudyGoal.create({
      userId,
      subject,
      goalDescription,
      priority,
      deadline: new Date(deadline),
      selectedChapters
    });
    res.status(201).json(goal);
  } catch (err) {
    console.error('❌ Lỗi tạo goal:', err.message);
    res.status(500).json({ error: 'Không thể tạo mục tiêu học tập', detail: err.message });
  }
};

exports.getGoals = async (req, res) => {
  try {
    const goals = await StudyGoal.find({ userId: req.user.userId });
    res.json(goals);
  } catch (err) {
    console.error('❌ Lỗi lấy danh sách goals:', err.message);
    res.status(500).json({ error: 'Không thể lấy danh sách mục tiêu học tập', detail: err.message });
  }
};

exports.getSubjectsFromSchedule = async (req, res) => {
  try {
    console.log('📥 [DEBUG] req.user:', req.user);

    const schedules = await Schedule.find({ userId: req.user.userId });
    console.log('📚 [DEBUG] Schedules:', schedules);

    const subjectIds = [...new Set(
      schedules
        .filter(s => s.subjectId)
        .map(s => s.subjectId.toString())
    )];

    console.log('📋 [DEBUG] Subject IDs:', subjectIds);

    let subjects = [];
    if (subjectIds.length > 0) {
      const subjectPromises = subjectIds.map(async (id) => {
        try {
          const response = await axios.get(`${GATEWAY_URL}/subjects/${id}`, {
            headers: { Authorization: req.headers.authorization }
          });
          return response.data.name;
        } catch (err) {
          console.error(`❌ Lỗi khi lấy tên môn học cho subjectId ${id}:`, err.message);
          return null;
        }
      });

      subjects = (await Promise.all(subjectPromises)).filter(name => name);
    }

    const legacySubjects = [...new Set(
      schedules
        .filter(s => s.subject && typeof s.subject === 'string' && s.subject.trim() !== '')
        .map(s => s.subject)
    )];

    subjects = [...new Set([...subjects, ...legacySubjects])];

    console.log('🎯 [DEBUG] Subjects:', subjects);
    res.json(subjects);
  } catch (err) {
    console.error('❌ Lỗi lấy môn học từ lịch học:', err.message);
    res.status(500).json({ error: 'Không thể lấy danh sách môn học', detail: err.message });
  }
};