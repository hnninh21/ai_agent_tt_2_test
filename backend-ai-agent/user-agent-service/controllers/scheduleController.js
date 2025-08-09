const Schedule = require('../models/Schedule');
const axios = require('axios');

const GATEWAY_URL = 'http://api-agent-gateway:8000';

// Hàm chuyển đổi timeSlot thành giờ bắt đầu và kết thúc (HH:mm)
const parseTimeSlot = (timeSlot) => {
  const [start, end] = timeSlot.split('-').map(time => time.trim());
  return { start, end };
};

// Hàm kiểm tra trùng thời gian
const checkTimeConflict = async (userId, date, timeSlot, excludeScheduleId = null) => {
  const { start: newStart, end: newEnd } = parseTimeSlot(timeSlot);
  const newStartTime = new Date(`1970-01-01T${newStart}:00Z`).getTime();
  const newEndTime = new Date(`1970-01-01T${newEnd}:00Z`).getTime();

  const schedules = await Schedule.find({ userId, date });
  for (const schedule of schedules) {
    if (excludeScheduleId && schedule._id.toString() === excludeScheduleId) continue;
    const { start: existingStart, end: existingEnd } = parseTimeSlot(schedule.timeSlot);
    const existingStartTime = new Date(`1970-01-01T${existingStart}:00Z`).getTime();
    const existingEndTime = new Date(`1970-01-01T${existingEnd}:00Z`).getTime();

    // Kiểm tra xem thời gian mới có nằm trong khoảng thời gian đã tồn tại hay không
    if (newStartTime < existingEndTime && newEndTime > existingStartTime) {
      return true; // Có xung đột
    }
  }
  return false; // Không có xung đột
};

exports.createSchedule = async (req, res) => {
  try {
    const { date, timeSlot, subject } = req.body;
    const userId = req.user.userId;

    // Kiểm tra định dạng timeSlot
    if (!/^\d{2}:\d{2}\s*-\s*\d{2}:\d{2}$/.test(timeSlot)) {
      return res.status(400).json({ error: 'Định dạng khung giờ không hợp lệ (HH:mm - HH:mm)' });
    }

    // Kiểm tra trùng thời gian
    const hasConflict = await checkTimeConflict(userId, date, timeSlot);
    if (hasConflict) {
      return res.status(400).json({ error: 'Khung giờ này đã có lịch học khác.' });
    }

    // Gọi subject-service để tìm hoặc tạo Subject
    let subjectRes = await axios.get(`${GATEWAY_URL}/subjects/list`, {
      headers: { Authorization: req.headers.authorization }
    });
    let existingSubject = subjectRes.data.find(s => s.name === subject);

    let subjectId;
    if (!existingSubject) {
      subjectRes = await axios.post(`${GATEWAY_URL}/subjects/create`, { name: subject }, {
        headers: { Authorization: req.headers.authorization }
      });
      subjectId = subjectRes.data.subject._id;
    } else {
      subjectId = existingSubject._id;
    }

    // Kiểm tra schedule trùng lặp
    const existingSchedule = await Schedule.findOne({
      userId,
      date,
      timeSlot,
      subjectId
    });
    if (existingSchedule) {
      return res.status(400).json({ error: 'Lịch học đã tồn tại với ngày, khung giờ và môn học này.' });
    }

    // Tạo Schedule
    const schedule = await Schedule.create({
      userId,
      date,
      timeSlot,
      subjectId
    });

    // Cập nhật Subject.schedules
    const subjectGetRes = await axios.get(`${GATEWAY_URL}/subjects/${subjectId}`, {
      headers: { Authorization: req.headers.authorization }
    });
    const existingSchedules = subjectGetRes.data.schedules || [];
    const newSchedules = [...existingSchedules, { date, timeSlot }];

    const dates = newSchedules.map(s => new Date(s.date));
    const minDate = new Date(Math.min(...dates)).toISOString().split('T')[0];
    const maxDate = new Date(Math.max(...dates)).toISOString().split('T')[0];

    await axios.put(`${GATEWAY_URL}/subjects/update/${subjectId}`, {
      schedules: newSchedules,
      startDate: minDate,
      endDate: maxDate
    }, {
      headers: { Authorization: req.headers.authorization }
    });

    res.status(201).json(schedule);
  } catch (err) {
    console.error('❌ Lỗi khi tạo lịch học:', err);
    res.status(500).json({ error: 'Tạo lịch học thất bại' });
  }
};

exports.updateSchedule = async (req, res) => {
  try {
    const { id } = req.params;
    const { date, timeSlot, subject } = req.body;
    const userId = req.user.userId;

    // Kiểm tra định dạng timeSlot
    if (timeSlot && !/^\d{2}:\d{2}\s*-\s*\d{2}:\d{2}$/.test(timeSlot)) {
      return res.status(400).json({ error: 'Định dạng khung giờ không hợp lệ (HH:mm - HH:mm)' });
    }

    // Kiểm tra trùng thời gian
    if (timeSlot && date) {
      const hasConflict = await checkTimeConflict(userId, date, timeSlot, id);
      if (hasConflict) {
        return res.status(400).json({ error: 'Khung giờ này đã có lịch học khác.' });
      }
    }

    // Tìm schedule
    const schedule = await Schedule.findOne({ _id: id, userId });
    if (!schedule) {
      return res.status(404).json({ error: 'Không tìm thấy lịch học.' });
    }

    // Tìm hoặc tạo subjectId
    let subjectId = schedule.subjectId;
    if (subject) {
      let subjectRes = await axios.get(`${GATEWAY_URL}/subjects/list`, {
        headers: { Authorization: req.headers.authorization }
      });
      let existingSubject = subjectRes.data.find(s => s.name === subject);

      if (!existingSubject) {
        subjectRes = await axios.post(`${GATEWAY_URL}/subjects/create`, { name: subject }, {
          headers: { Authorization: req.headers.authorization }
        });
        subjectId = subjectRes.data.subject._id;
      } else {
        subjectId = existingSubject._id;
      }
    }

    // Cập nhật schedule
    const updatedSchedule = await Schedule.findOneAndUpdate(
      { _id: id, userId },
      { $set: { date: date || schedule.date, timeSlot: timeSlot || schedule.timeSlot, subjectId } },
      { new: true }
    );

    // Cập nhật Subject.schedules
    const subjectGetRes = await axios.get(`${GATEWAY_URL}/subjects/${subjectId}`, {
      headers: { Authorization: req.headers.authorization }
    });
    let existingSchedules = subjectGetRes.data.schedules || [];
    existingSchedules = existingSchedules.filter(s => !(s.date === schedule.date && s.timeSlot === schedule.timeSlot));
    if (date && timeSlot) {
      existingSchedules.push({ date, timeSlot });
    } else {
      existingSchedules.push({ date: schedule.date, timeSlot: schedule.timeSlot });
    }

    const dates = existingSchedules.map(s => new Date(s.date));
    const minDate = new Date(Math.min(...dates)).toISOString().split('T')[0];
    const maxDate = new Date(Math.max(...dates)).toISOString().split('T')[0];

    await axios.put(`${GATEWAY_URL}/subjects/update/${subjectId}`, {
      schedules: existingSchedules,
      startDate: minDate,
      endDate: maxDate
    }, {
      headers: { Authorization: req.headers.authorization }
    });

    res.json(updatedSchedule);
  } catch (err) {
    console.error('❌ Lỗi khi cập nhật lịch học:', err);
    res.status(500).json({ error: 'Cập nhật lịch học thất bại' });
  }
};

exports.deleteSchedule = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    // Tìm schedule
    const schedule = await Schedule.findOne({ _id: id, userId });
    if (!schedule) {
      return res.status(404).json({ error: 'Không tìm thấy lịch học.' });
    }

    // Xóa schedule
    await Schedule.deleteOne({ _id: id, userId });

    // Cập nhật Subject.schedules
    const subjectGetRes = await axios.get(`${GATEWAY_URL}/subjects/${schedule.subjectId}`, {
      headers: { Authorization: req.headers.authorization }
    });
    let existingSchedules = subjectGetRes.data.schedules || [];
    existingSchedules = existingSchedules.filter(s => !(s.date === schedule.date && s.timeSlot === schedule.timeSlot));

    const dates = existingSchedules.map(s => new Date(s.date));
    const minDate = dates.length > 0 ? new Date(Math.min(...dates)).toISOString().split('T')[0] : null;
    const maxDate = dates.length > 0 ? new Date(Math.max(...dates)).toISOString().split('T')[0] : null;

    await axios.put(`${GATEWAY_URL}/subjects/update/${schedule.subjectId}`, {
      schedules: existingSchedules,
      startDate: minDate,
      endDate: maxDate
    }, {
      headers: { Authorization: req.headers.authorization }
    });

    res.json({ message: 'Xóa lịch học thành công.' });
  } catch (err) {
    console.error('❌ Lỗi khi xóa lịch học:', err);
    res.status(500).json({ error: 'Xóa lịch học thất bại' });
  }
};

exports.getSchedules = async (req, res) => {
  // Hàm hiện tại không cần thay đổi, đã đủ tốt
  try {
    const { startDate, endDate, subjectId } = req.query;
    const userId = req.user.userId;
    let query = { userId };

    if (subjectId) {
      query.subjectId = subjectId;
    }
    if (startDate && endDate) {
      query.date = { $gte: startDate, $lte: endDate };
    }

    const schedules = await Schedule.find(query);

    const subjectRes = await axios.get(`${GATEWAY_URL}/subjects/list`, {
      headers: { Authorization: req.headers.authorization }
    });
    const subjectMap = new Map(subjectRes.data.map(s => [s._id, s.name]));

    const validSchedules = schedules.filter(s => s.subjectId != null);
    if (schedules.length !== validSchedules.length) {
      console.warn(`[WARNING] Found ${schedules.length - validSchedules.length} schedules with invalid subjectId for user ${userId}`);
    }

    const schedulesWithSubject = validSchedules.map(s => ({
      ...s.toObject(),
      subject: subjectMap.get(s.subjectId.toString()) || 'Unknown'
    }));

    res.json(schedulesWithSubject);
  } catch (err) {
    console.error('❌ Lỗi khi lấy lịch học:', err);
    res.status(500).json({ error: 'Không thể lấy danh sách lịch học' });
  }
};

exports.getSubjectsFromSchedule = async (req, res) => {
  // Hàm hiện tại không cần thay đổi
  try {
    const schedules = await Schedule.find({ userId: req.user.userId });

    const validSubjectIds = [...new Set(
      schedules
        .filter(s => s.subjectId != null)
        .map(s => s.subjectId.toString())
    )];
    if (schedules.length !== validSubjectIds.length + (schedules.length - validSubjectIds.length)) {
      console.warn(`[WARNING] Found invalid subjectIds in schedules for user ${req.user.userId}`);
    }

    const subjectRes = await axios.get(`${GATEWAY_URL}/subjects/list`, {
      headers: { Authorization: req.headers.authorization }
    });
    const subjectMap = new Map(subjectRes.data.map(s => [s._id, s.name]));

    const uniqueSubjects = validSubjectIds.map(id => subjectMap.get(id) || 'Unknown').filter(name => name !== 'Unknown');

    res.json(uniqueSubjects);
  } catch (err) {
    console.error('❌ Lỗi khi lấy danh sách môn học:', err);
    res.status(500).json({ error: 'Không thể lấy danh sách môn học' });
  }
};