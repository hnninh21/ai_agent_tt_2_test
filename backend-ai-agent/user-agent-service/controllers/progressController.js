const Progress = require('../models/Progress');
const ChatHistory = require('../models/ChatHistory');
const mongoose = require('mongoose');
const axios = require('axios');

// Lấy tiến độ học của một môn học
exports.getProgress = async (req, res) => {
  try {
    const { subjectId } = req.params;
    const userId = req.user?.userId;

    console.log('[USER-SERVICE] 📥 getProgress:', { userId, subjectId });

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    // Fetch subject với chapters từ subject-service
    const subjectRes = await axios.get(
      `http://api-agent-gateway:8000/subjects/${subjectId}`,
      { headers: { Authorization: req.headers.authorization } }
    );
    const subject = subjectRes.data;
    if (!subject) {
      return res.status(404).json({ error: 'Không tìm thấy môn học.' });
    }
    const chapters = subject.chapters || [];
    const totalChapters = chapters.length;

    // Fetch all ExerciseResults cho subject
    let exerciseResults = [];
    try {
      const resultsRes = await axios.get(
        'http://api-agent-gateway:8000/exercises/results', // Sửa từ /exercise/results thành /exercises/results
        {
          headers: { Authorization: req.headers.authorization },
          params: { subjectId, userId },
        }
      );
      exerciseResults = resultsRes.data || [];
    } catch (err) {
      if (err.response?.status === 404) {
        console.warn('[USER-SERVICE] No exercise results found for subject:', subjectId);
        // Tiếp tục với exerciseResults rỗng thay vì ném lỗi
      } else {
        console.error('[USER-SERVICE] Error fetching exercise results:', err.message);
        throw err; // Ném lỗi khác nếu không phải 404
      }
    }

    // Tính số chapter hoàn thành (có ít nhất 1 attempt score >70%)
    let completedChapters = 0;
    chapters.forEach((chapter) => {
      const chapterResult = exerciseResults.find((r) => r.chapterId?.toString() === chapter._id.toString());
      if (chapterResult && chapterResult.attempts.some((a) => a.score > 70)) {
        completedChapters++;
      }
    });

    const completionPercentage = totalChapters > 0 ? (completedChapters / totalChapters) * 100 : 0;

    let progress = await Progress.findOne({ userId, subjectId });
    if (!progress) {
      progress = new Progress({ userId, subjectId, completionPercentage, knowledgeGaps: [] });
    } else {
      progress.completionPercentage = completionPercentage;
    }
    await progress.save();

    res.json(progress);
  } catch (err) {
    console.error('[USER-SERVICE] ❌ Lỗi khi lấy tiến độ:', err.message);
    res.status(500).json({ error: 'Không thể lấy tiến độ học.', detail: err.message });
  }
};

// Cập nhật tiến độ thủ công
exports.updateProgress = async (req, res) => {
  try {
    const { subjectId } = req.params;
    const { completionPercentage, knowledgeGaps } = req.body;
    const userId = req.user?.userId;

    console.log('[USER-SERVICE] 📥 updateProgress:', { userId, subjectId, completionPercentage, knowledgeGaps });

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    if (completionPercentage === undefined || completionPercentage < 0 || completionPercentage > 100) {
      return res.status(400).json({ error: 'Phần trăm hoàn thành không hợp lệ.' });
    }

    const progress = await Progress.findOneAndUpdate(
      { userId, subjectId },
      { completionPercentage, knowledgeGaps: knowledgeGaps || [], updatedAt: new Date() },
      { new: true, upsert: true }
    );

    res.json({ message: 'Cập nhật tiến độ thành công.', progress });
  } catch (err) {
    console.error('[USER-SERVICE] ❌ Lỗi khi cập nhật tiến độ:', err.message);
    res.status(500).json({ error: 'Không thể cập nhật tiến độ.', detail: err.message });
  }
};

// Phân tích tiến độ từ ExerciseResults và generate gaps dùng AI
exports.analyzeProgress = async (req, res) => {
  try {
    const { subjectId } = req.params;
    const userId = req.user?.userId;

    console.log('[USER-SERVICE] 📥 analyzeProgress:', { userId, subjectId });

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    if (!subjectId) {
      return res.status(400).json({ error: 'Thiếu subjectId.' });
    }

    let subjectObjectId;
    try {
      subjectObjectId = new mongoose.Types.ObjectId(subjectId);
    } catch (err) {
      console.error('[USER-SERVICE] ❌ Invalid subjectId format:', subjectId);
      return res.status(400).json({ error: 'subjectId không hợp lệ.', detail: err.message });
    }

    // Fetch subject với chapters
    const subjectRes = await axios.get(
      `http://api-agent-gateway:8000/subjects/${subjectId}`,
      { headers: { Authorization: req.headers.authorization } }
    );
    const subject = subjectRes.data;
    if (!subject) {
      return res.status(404).json({ error: 'Không tìm thấy môn học.' });
    }
    const chapters = subject.chapters || [];
    const totalChapters = chapters.length;

    // Fetch ExerciseResults cho subject
    let exerciseResults = [];
    try {
      const resultsRes = await axios.get(
        'http://api-agent-gateway:8000/exercises/results', // Sửa từ /exercise/results thành /exercises/results
        {
          headers: { Authorization: req.headers.authorization },
          params: { subjectId, userId },
        }
      );
      exerciseResults = resultsRes.data || [];
    } catch (err) {
      if (err.response?.status === 404) {
        console.warn('[USER-SERVICE] No exercise results found for subject:', subjectId);
      } else {
        console.error('[USER-SERVICE] Error fetching exercise results:', err.message);
        throw err;
      }
    }

    // Tính completionPercentage
    let completedChapters = 0;
    const newKnowledgeGaps = [];

    for (const chapter of chapters) {
      const chapterResult = exerciseResults.find((r) => r.chapterId?.toString() === chapter._id.toString());
      if (chapterResult && chapterResult.attempts.length > 0) {
        const attempts = chapterResult.attempts;
        const maxScore = Math.max(...attempts.map(a => a.score));
        const latestAttempt = attempts[attempts.length - 1];
        const previousMax = attempts.slice(0, -1).length > 0 ? Math.max(...attempts.slice(0, -1).map(a => a.score)) : 0;

        if (maxScore > 70) {
          completedChapters++;
        }

        // Regenerate gaps nếu score cải thiện (latest > previous max) hoặc chưa có gaps
        const existingGap = newKnowledgeGaps.find(g => g.chapterId.toString() === chapter._id.toString());
        const regenerate = latestAttempt.score > previousMax || !existingGap;

        if (regenerate) {
          // Fetch wrong answers từ latest attempt
          const wrongItems = [];
          latestAttempt.answers.forEach((ans, i) => {
            const correct = latestAttempt.correctAnswers[i];
            if (correct && ans.answer !== correct.correctAnswer) { // For MC
              const exercise = { _id: ans.exerciseId }; // Assume fetch question if needed
              wrongItems.push({
                question: `Question ID: ${ans.exerciseId}`,
                userAnswer: ans.answer,
                correctAnswer: correct.correctAnswer,
              });
            } else if (!correct.correctAnswer) { // For essay, include all as potential
              wrongItems.push({
                question: `Essay Question ID: ${ans.exerciseId}`,
                userAnswer: ans.answer,
              });
            }
          });

          if (wrongItems.length > 0) {
            // Build prompt for DeepSeek
            const prompt = `
              Bạn là trợ lý học tập. Đánh giá lỗ hổng kiến thức dựa trên chapter content: ${chapter.content || 'Không có content.'}.
              Wrong answers: ${wrongItems.map(item => `Question: ${item.question}, User: ${item.userAnswer}, Correct: ${item.correctAnswer || 'N/A'}`).join('\\n')}.
              Generate knowledge gaps: array of strings mô tả lỗ hổng.
              Trả về JSON: {"gaps": ["gap1", "gap2"]}
            `;

            console.log('[USER-SERVICE] 📤 Sending prompt to DeepSeek for gaps:', prompt);

            const aiResponse = await axios.post(
              'http://api-agent-gateway:8000/ai/ask',
              { prompt },
              { headers: { Authorization: req.headers.authorization } }
            );

            let aiResult;
            try {
              const reply = aiResponse.data?.reply || '';
              const match = reply.match(/```json\s*([\s\S]*?)\s*```/i);
              if (match && match[1]) {
                aiResult = JSON.parse(match[1]);
              }
            } catch (parseErr) {
              console.error('[USER-SERVICE] ❌ Parse error for gaps:', parseErr.message);
              aiResult = { gaps: [] };
            }

            newKnowledgeGaps.push({
              chapterId: chapter._id,
              gaps: aiResult.gaps || [],
            });
          } else {
            newKnowledgeGaps.push({
              chapterId: chapter._id,
              gaps: [],
            });
          }
        } else {
          // Keep old gaps if not regenerate
          const oldProgress = await Progress.findOne({ userId, subjectId });
          const oldGap = oldProgress?.knowledgeGaps.find(g => g.chapterId.toString() === chapter._id.toString());
          if (oldGap) {
            newKnowledgeGaps.push(oldGap);
          }
        }
      }
    }

    const completionPercentage = totalChapters > 0 ? (completedChapters / totalChapters) * 100 : 0;

    const progress = await Progress.findOneAndUpdate(
      { userId, subjectId: subjectObjectId },
      {
        completionPercentage,
        knowledgeGaps: newKnowledgeGaps,
        updatedAt: new Date(),
      },
      { new: true, upsert: true }
    );

    res.json({ message: 'Phân tích tiến độ thành công.', progress });
  } catch (err) {
    console.error('[USER-SERVICE] ❌ Lỗi khi phân tích tiến độ:', err.message);
    res.status(500).json({ error: 'Không thể phân tích tiến độ.', detail: err.message });
  }
};