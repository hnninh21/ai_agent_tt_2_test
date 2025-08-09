const Plan = require('../models/Plan');
const axios = require('axios');

exports.generatePlan = async (req, res) => {
  try {
    const { goals = [], weekStart, weekEnd } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    const currentDate = new Date('2025-08-08');
    let rangeStart = weekStart;
    let rangeEnd = weekEnd;

    if (!weekStart || !weekEnd) {
      const schedulesRes = await axios.get('http://api-agent-gateway:8000/schedules', {
        headers: { Authorization: req.headers.authorization }
      });
      const schedules = schedulesRes.data || [];

      if (schedules.length === 0) {
        return res.status(404).json({ error: 'Không có lịch học để tạo kế hoạch.' });
      }

      const scheduleDates = schedules
        .map(sch => new Date(sch.date))
        .filter(d => !isNaN(d) && d >= currentDate);
      if (scheduleDates.length === 0) {
        return res.status(404).json({ error: 'Không có lịch học từ ngày hiện tại trở đi.' });
      }

      const currentMonday = new Date(currentDate);
      currentMonday.setDate(currentDate.getDate() - (currentDate.getDay() === 0 ? 6 : currentDate.getDay() - 1));
      rangeStart = currentMonday.toISOString().split('T')[0];
      rangeEnd = new Date(Math.max(...scheduleDates)).toISOString().split('T')[0];
    }

    if (isNaN(new Date(rangeStart)) || isNaN(new Date(rangeEnd))) {
      return res.status(400).json({ error: 'Định dạng ngày không hợp lệ cho rangeStart hoặc rangeEnd.' });
    }

    const schedulesRes = await axios.get('http://api-agent-gateway:8000/schedules', {
      params: { startDate: rangeStart, endDate: rangeEnd },
      headers: { Authorization: req.headers.authorization }
    });
    let schedules = schedulesRes.data || [];

    const subjectMap = {};
    const subjectIds = [...new Set(schedules.map(s => s.subjectId?.toString()).filter(id => id))];
    if (subjectIds.length > 0) {
      for (const id of subjectIds) {
        try {
          const subjRes = await axios.get(`http://api-agent-gateway:8000/subjects/${id}`, {
            headers: { Authorization: req.headers.authorization }
          });
          subjectMap[id] = subjRes.data.name || 'Môn học không xác định';
        } catch (err) {
          console.error(`[PLAN-SERVICE] Lỗi fetch tên môn cho subjectId ${id}:`, err.message);
          subjectMap[id] = 'Môn học không xác định';
        }
      }
    }

    const schedulesJson = JSON.stringify(schedules.map(s => ({
      date: s.date,
      timeSlot: s.timeSlot,
      subject: s.subject || subjectMap[s.subjectId?.toString()] || 'Môn học không xác định'
    })));

    // Xử lý selectedChapters và knowledgeGaps
    const goalsWithKnowledgeGaps = await Promise.all(goals.map(async (goal) => {
      if (goal.selectedChapters?.length > 0 && goal.subjectId) {
        try {
          const progressRes = await axios.get(`http://api-agent-gateway:8000/progress/${goal.subjectId}`, {
            headers: { Authorization: req.headers.authorization }
          });
          const knowledgeGaps = progressRes.data.knowledgeGaps || [];
          const subjectRes = await axios.get(`http://api-agent-gateway:8000/subjects/${goal.subjectId}`, {
            headers: { Authorization: req.headers.authorization }
          });
          const chapters = subjectRes.data.chapters || [];
          const selectedChapterDetails = chapters
            .filter(ch => goal.selectedChapters.includes(ch._id.toString()))
            .map(ch => ({
              _id: ch._id,
              name: ch.name,
              content: ch.content || 'Không có nội dung'
            }));
          const selectedKnowledgeGaps = knowledgeGaps.filter(kg => goal.selectedChapters.includes(kg.chapterId.toString()));
          return { ...goal, selectedChapterDetails, knowledgeGaps: selectedKnowledgeGaps };
        } catch (err) {
          console.error(`[PLAN-SERVICE] Lỗi fetch progress hoặc chapters cho subjectId ${goal.subjectId}:`, err.message);
          return { ...goal, selectedChapterDetails: [], knowledgeGaps: [] };
        }
      }
      return { ...goal, selectedChapterDetails: [], knowledgeGaps: [] };
    }));

    const goalsJson = JSON.stringify(goalsWithKnowledgeGaps);

    const prompt = `
      Bạn là trợ lý học tập thông minh. Dựa trên lịch học [${schedulesJson}] và mục tiêu [${goalsJson}], generate kế hoạch học tập thông minh bằng tiếng Việt cho khoảng từ ${rangeStart} đến ${rangeEnd}:
      - Phân bổ thời gian trải đều trước deadline cho goals (ví dụ ôn dần từ tuần 1 cho deadline tuần 4, tránh dồn sát nút, ưu tiên 1-2 ngày trước).
      - Ưu tiên goals quan trọng: Infer từ description (e.g., "Kiểm tra 45p" cao hơn "15p"), hoặc priority (high > medium > low); ví dụ ưu tiên Toán 45p trước Hóa 15p, vẫn giữ minimum plan cho môn khác (ôn cơ bản/làm BT).
      - Bao quát hết môn trong schedules, không bỏ sót; nếu thay đổi goals, thích nghi ưu tiên mới nhưng vẫn cover all.
      - Nếu ngày X bận (nhiều môn), gợi ý ôn thêm ở ngày trước (X-1); nếu ít, học môn sau vào X; luôn plan trước ngày học chính thức.
      - Ràng buộc đặc biệt: Nếu goalDescription chứa từ khóa "Kiểm tra" hoặc "Thi", thời gian của kế hoạch (time) phải TRƯỚC thời gian bắt đầu của timeSlot của môn học trong cùng ngày từ schedules (ví dụ: nếu môn Địa lý có timeSlot "09:00-11:00" và goal là "Kiểm tra 45 phút", thì kế hoạch ôn tập phải có time trước 09:00 trong cùng ngày hoặc ngày trước).
      - Nếu có selectedChapterDetails và knowledgeGaps trong goals, ưu tiên tạo kế hoạch tập trung khắc phục các knowledgeGaps (nếu có) của các chương đã chọn, kết hợp với nội dung của selectedChapterDetails.
      - Edge cases: No goals → simple plan (ôn bài cũ/làm BT sau ngày học); goals thay đổi → overwrite với ưu tiên mới; no selectedChapters → dựa trên goalDescription và schedules.
      Trả về đúng định dạng JSON duy nhất: {plan: array[{day: 'YYYY-MM-DD', time: 'HH:MM-HH:MM', subject: 'Tên môn', activity: 'Mô tả hoạt động', reason: 'Lý do gợi ý'}]}
      Không trả thêm text nào ngoài JSON.
    `;

    console.log('[PLAN-SERVICE] 📤 Sending prompt to DeepSeek for plan:', prompt);

    const aiResponse = await axios.post(
      'http://api-agent-gateway:8000/ai/ask',
      { prompt },
      { headers: { Authorization: req.headers.authorization }
    });

    const reply = aiResponse.data?.reply || '';
    console.log('[PLAN-SERVICE] 📥 DeepSeek response for plan:', reply);

    let planJson;
    const match = reply.match(/{[\s\S]*}/);
    if (match) {
      try {
        planJson = JSON.parse(match[0]);
      } catch (parseErr) {
        console.error('[PLAN-SERVICE] ❌ JSON parse error:', parseErr.message);
        return res.status(500).json({ error: 'Lỗi parse JSON từ AI.', detail: parseErr.message });
      }
    } else {
      return res.status(500).json({ error: 'Phản hồi từ AI không chứa JSON hợp lệ.', detail: reply });
    }

    let plan = planJson.plan || [];
    if (!Array.isArray(plan)) {
      return res.status(500).json({ error: 'Plan từ AI không phải mảng hợp lệ.', detail: JSON.stringify(planJson) });
    }

    plan = plan.map(item => {
      const itemDate = new Date(item.day);
      const itemMonday = new Date(itemDate);
      itemMonday.setDate(itemMonday.getDate() - (itemMonday.getDay() === 0 ? 6 : itemMonday.getDay() - 1));
      const weekDelta = Math.floor((itemMonday - new Date(rangeStart)) / (1000 * 60 * 60 * 24 * 7)) + 1;
      return { ...item, week: weekDelta };
    });

    await Plan.updateOne(
      { userId, rangeStart, rangeEnd },
      {
        $set: {
          planDetails: plan,
          generatedAt: new Date()
        }
      },
      { upsert: true }
    );

    res.json({ plan });
  } catch (err) {
    console.error('[PLAN-SERVICE] ❌ generatePlan error:', err.message);
    return res.status(500).json({ error: 'Không thể generate kế hoạch.', detail: err.message });
  }
};

exports.getPlans = async (req, res) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId.' });
    }

    const { rangeStart, rangeEnd, week } = req.query;
    let query = { userId };

    if (rangeStart && rangeEnd) {
      query.rangeStart = rangeStart;
      query.rangeEnd = rangeEnd;
    } else if (week) {
      const currentDate = new Date('2025-08-08');
      const currentMonday = new Date(currentDate);
      currentMonday.setDate(currentMonday.getDate() - (currentMonday.getDay() === 0 ? 6 : currentMonday.getDay() - 1));
      const targetMonday = new Date(currentMonday);
      targetMonday.setDate(targetMonday.getDate() + (parseInt(week) - 1) * 7);
      const targetSunday = new Date(targetMonday);
      targetSunday.setDate(targetSunday.getDate() + 6);
      query.rangeStart = targetMonday.toISOString().split('T')[0];
      query.rangeEnd = targetSunday.toISOString().split('T')[0];
    }

    const plans = await Plan.find(query).sort({ generatedAt: -1 });

    if (plans.length === 0) {
      return res.json([]);
    }

    res.json(plans);
  } catch (err) {
    console.error('[PLAN-SERVICE] ❌ getPlans error:', err.message);
    return res.status(500).json({ error: 'Không thể fetch plans.', detail: err.message });
  }
};