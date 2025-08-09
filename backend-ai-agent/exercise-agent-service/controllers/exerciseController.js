const mongoose = require('mongoose');
const Exercise = require('../models/Exercise');
const ExerciseResult = require('../models/ExerciseResult');
const Submission = require('../models/Submission');
const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');
const { uploadFile, getFile } = require('../utils/fileStorage');
const { extractPDF, extractWord, extractText } = require('../utils/fileExtractor');
const { calculateScore } = require('../utils/scoreHelper');

// Tạo bài tập bằng DeepSeek API
exports.generateExercise = async (req, res) => {
  try {
    const { subjectId, chapterId, type, numQuestions = 5 } = req.body; // Mặc định 5 nếu không gửi
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    // Kiểm tra đầu vào
    if (!subjectId || !type) {
      return res.status(400).json({ error: 'Thiếu subjectId hoặc type.' });
    }

    if (!['multiple-choice', 'essay'].includes(type)) {
      return res.status(400).json({ error: 'Type phải là "multiple-choice" hoặc "essay".' });
    }

    if (!Number.isInteger(numQuestions) || numQuestions < 1 || numQuestions > 50) {
      return res.status(400).json({ error: 'Số lượng câu hỏi phải là số nguyên từ 1 đến 50.' });
    }

    // Gọi API subject-agent-service để lấy danh sách môn học và chương
    const subjectResponse = await axios.get(
      'http://api-agent-gateway:8000/subjects/list',
      { headers: { Authorization: req.headers.authorization } }
    );

    const subject = subjectResponse.data.find(s => s._id === subjectId && s.userId === userId);
    if (!subject) {
      return res.status(404).json({ error: `Không tìm thấy môn học với ID ${subjectId} hoặc bạn không có quyền truy cập.` });
    }

    let chapterName = 'Không xác định';
    let chapterResources = [];
    if (chapterId) {
      const chapter = subject.chapters.find(c => c._id.toString() === chapterId && c.subjectId.toString() === subjectId);
      if (!chapter) {
        return res.status(404).json({ error: `Không tìm thấy chương với ID ${chapterId}.` });
      }
      chapterName = chapter.name;
      chapterResources = chapter.resources || [];
    }

    // Tạo thư mục logs nếu chưa tồn tại
    const logDir = './logs';
    try {
      await fs.mkdir(logDir, { recursive: true });
    } catch (err) {
      console.error('[EXERCISE-SERVICE] Lỗi khi tạo thư mục logs:', err.message);
    }

    // Trích xuất nội dung từ Subject.resources
    let subjectResourcesContent = '';
    let totalContentLength = 0;
    if (subject.resources && subject.resources.length > 0) {
      for (const resource of subject.resources) {
        try {
          const fileResponse = await axios.get(
            `http://api-agent-gateway:8000/subjects/files/${resource.fileUrl}`,
            { headers: { Authorization: req.headers.authorization } }
          );
          const content = fileResponse.data.content;
          try {
            await fs.appendFile(
              path.join(logDir, 'file_content.log'),
              `[${new Date().toISOString()}] Subject File: ${resource.fileName}\n${content}\n\n`
            );
          } catch (logErr) {
            console.error(`[EXERCISE-SERVICE] Lỗi khi ghi log file ${resource.fileName}:`, logErr.message);
          }
          subjectResourcesContent += `Tài liệu môn học "${resource.fileName}": ${content}\n`;
          totalContentLength += content.length;
        } catch (err) {
          console.error(`[EXERCISE-SERVICE] Lỗi khi lấy nội dung file ${resource.fileName}:`, err.message);
        }
      }
    }

    // Trích xuất nội dung từ Chapter.resources
    let chapterResourcesContent = '';
    if (chapterResources.length > 0) {
      for (const resource of chapterResources) {
        try {
          const fileResponse = await axios.get(
            `http://api-agent-gateway:8000/subjects/files/${resource.fileUrl}`,
            { headers: { Authorization: req.headers.authorization } }
          );
          const content = fileResponse.data.content;
          try {
            await fs.appendFile(
              path.join(logDir, 'file_content.log'),
              `[${new Date().toISOString()}] Chapter File: ${resource.fileName}\n${content}\n\n`
            );
          } catch (logErr) {
            console.error(`[EXERCISE-SERVICE] Lỗi khi ghi log file ${resource.fileName}:`, logErr.message);
          }
          chapterResourcesContent += `Chương "${chapterName}", tài liệu "${resource.fileName}": ${content}\n`;
          totalContentLength += content.length;
        } catch (err) {
          console.error(`[EXERCISE-SERVICE] Lỗi khi lấy nội dung file ${resource.fileName}:`, err.message);
        }
      }
    }

    // Kiểm tra giới hạn tổng nội dung (260.000 ký tự)
    const MAX_CONTENT_LENGTH = 260000;
    if (totalContentLength > MAX_CONTENT_LENGTH) {
      const excessLength = totalContentLength - MAX_CONTENT_LENGTH;
      const suggestion = subject.chapters.length >= 2 
        ? 'Vui lòng tải lại file có nội dung ngắn hơn hoặc chọn ít chương hơn.'
        : 'Vui lòng tải lại file có nội dung ngắn hơn.';
      return res.status(400).json({
        error: `Vượt quá độ dài file cho phép. Tổng nội dung vượt ${excessLength} ký tự so với giới hạn ${MAX_CONTENT_LENGTH} ký tự. ${suggestion}`,
      });
    }

    // Tạo prompt cho DeepSeek
    const prompt = `
      Bạn là trợ lý học tập. Tạo ${numQuestions} câu hỏi ${type === 'multiple-choice' ? 'trắc nghiệm (4 đáp án, chỉ 1 đúng)' : 'tự luận'} 
      cho môn "${subject.name}", chương "${chapterName}". 
      Nội dung tài liệu môn học: ${subjectResourcesContent || 'Không có tài liệu.'}
      Nội dung tài liệu chương: ${chapterResourcesContent || 'Không có tài liệu.'}
      Trả về kết quả dưới dạng JSON array thuần, mỗi phần tử gồm:
      - "question": câu hỏi (string)
      - "options": mảng 4 phương án (array of strings, chỉ áp dụng cho trắc nghiệm)
      - "correctAnswer": đáp án đúng (string, chỉ áp dụng cho trắc nghiệm, để trống nếu tự luận)
      - "type": loại câu hỏi ("multiple-choice" hoặc "essay")
      Chỉ trả về JSON array duy nhất.
    `;

    console.log('[EXERCISE-SERVICE] 📤 Sending prompt to DeepSeek:', prompt);

    // Ghi log prompt đầy đủ vào file
    try {
      await fs.appendFile(
        path.join(logDir, 'prompt.log'),
        `[${new Date().toISOString()}] Prompt:\n${prompt}\n\n`
      );
    } catch (logErr) {
      console.error('[EXERCISE-SERVICE] Lỗi khi ghi log prompt:', logErr.message);
    }

    // Gọi API DeepSeek
    const aiResponse = await axios.post(
      'http://api-agent-gateway:8000/ai/ask',
      { prompt },
      { headers: { Authorization: req.headers.authorization } }
    );

    // Xử lý phản hồi từ AI
    let exercises;
    try {
      const reply = aiResponse.data?.reply || '';
      const match = reply.match(/```json\s*([\s\S]*?)\s*```/i);
      if (!match || !match[1]) {
        return res.status(500).json({ error: 'Phản hồi từ AI không chứa JSON hợp lệ.' });
      }
      exercises = JSON.parse(match[1]);

      // Kiểm tra định dạng exercises
      if (!Array.isArray(exercises) || exercises.length !== numQuestions) {
        return res.status(500).json({ error: `Dữ liệu bài tập từ AI không hợp lệ. Yêu cầu ${numQuestions} câu hỏi nhưng nhận được ${exercises.length}.` });
      }
      if (type === 'multiple-choice' && exercises.some(ex => !ex.options || ex.options.length !== 4)) {
        return res.status(500).json({ error: 'Một số câu hỏi trắc nghiệm không có đủ 4 phương án.' });
      }
    } catch (parseError) {
      console.error('[EXERCISE-SERVICE] ❌ JSON parse error:', parseError.message);
      return res.status(500).json({ error: 'Lỗi khi parse JSON từ AI.', detail: parseError.message });
    }

    // Tạo và lưu bài tập
    const exerciseDocs = exercises.map(ex => ({
      subjectId,
      chapterId: chapterId || null,
      question: ex.question || '',
      options: ex.options || [],
      correctAnswer: ex.correctAnswer || '',
      type,
      createdAt: new Date(),
    }));

    // Kiểm tra dữ liệu trước khi lưu
    if (exerciseDocs.some(doc => !doc.question || (type === 'multiple-choice' && doc.options.length !== 4))) {
      return res.status(500).json({ error: 'Một số bài tập không có câu hỏi hoặc phương án hợp lệ.' });
    }

    const savedExercises = await Exercise.insertMany(exerciseDocs);
    res.status(201).json({ message: 'Tạo bài tập thành công.', exercises: savedExercises });
  } catch (err) {
    console.error('[EXERCISE-SERVICE] ❌ Lỗi khi tạo bài tập:', err.message);
    res.status(500).json({ error: 'Không thể tạo bài tập.', detail: err.message });
  }
};

// Lấy danh sách bài tập theo subjectId và chapterId
exports.getExercises = async (req, res) => {
  try {
    const { subjectId, chapterId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    // Kiểm tra format subjectId (ObjectId 24 hex chars)
    if (!mongoose.Types.ObjectId.isValid(subjectId)) {
      return res.status(400).json({ error: 'Invalid subjectId format.' });
    }

    // Gọi API subject-agent-service để kiểm tra môn học
    const subjectResponse = await axios.get(
      'http://api-agent-gateway:8000/subjects/list',
      { headers: { Authorization: req.headers.authorization } }
    );

    const subject = subjectResponse.data.find(s => s._id === subjectId && s.userId === userId);
    if (!subject) {
      return res.status(404).json({ error: `Không tìm thấy môn học với ID ${subjectId} hoặc bạn không có quyền truy cập.` });
    }

    // Kiểm tra chương nếu có
    if (chapterId) {
      if (!mongoose.Types.ObjectId.isValid(chapterId)) {
        return res.status(400).json({ error: 'Invalid chapterId format.' });
      }
      const chapter = subject.chapters.find(c => c._id.toString() === chapterId && c.subjectId.toString() === subjectId);
      if (!chapter) {
        return res.status(404).json({ error: `Không tìm thấy chương với ID ${chapterId}.` });
      }
    }

    // Xây dựng query
    const query = { subjectId };
    if (chapterId) {
      query.chapterId = chapterId;
    }

    const exercises = await Exercise.find(query).lean();
    res.json(exercises);
  } catch (err) {
    console.error('[EXERCISE-SERVICE] ❌ Lỗi khi lấy danh sách bài tập:', err.message);
    res.status(500).json({ error: 'Không thể lấy danh sách bài tập.', detail: err.message });
  }
};

// Lấy danh sách submissions
exports.getSubmissions = async (req, res) => {
  try {
    const { subjectId, chapterId } = req.query;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    const query = { userId };
    if (subjectId) {
      query.subjectId = subjectId;
    }
    if (chapterId) {
      query.chapterId = chapterId;
    }

    const submissions = await Submission.find(query).lean();
    res.json(submissions);
  } catch (err) {
    console.error('[EXERCISE-SERVICE] ❌ Lỗi khi lấy danh sách bài nộp:', err.message);
    res.status(500).json({ error: 'Không thể lấy danh sách bài nộp.', detail: err.message });
  }
};

// Lấy danh sách ExerciseResults
exports.getResults = async (req, res) => {
  try {
    const { subjectId, chapterId } = req.query;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    const query = { userId };
    if (subjectId) {
      query.subjectId = subjectId;
    }
    if (chapterId) {
      query.chapterId = chapterId;
    }

    const results = await ExerciseResult.find(query).lean();
    res.json(results);
  } catch (err) {
    console.error('[EXERCISE-SERVICE] ❌ Lỗi khi lấy danh sách kết quả bài tập:', err.message);
    res.status(500).json({ error: 'Không thể lấy danh sách kết quả bài tập.', detail: err.message });
  }
};

// Internal handle submit (DRY for submit and reattempt)
const handleSubmit = async (req, res, isReattempt = false) => {
  try {
    const { subjectId, chapterId, answers } = req.body || {};
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    // Tạo thư mục logs nếu chưa tồn tại
    const logDir = './logs';
    try {
      await fs.mkdir(logDir, { recursive: true });
    } catch (err) {
      console.error('[EXERCISE-SERVICE] Lỗi khi tạo thư mục logs:', err.message);
    }

    // Kiểm tra đầu vào
    if (!subjectId) {
      return res.status(400).json({ error: 'Thiếu subjectId.' });
    }

    // Gọi API subject-agent-service để kiểm tra môn học
    const subjectResponse = await axios.get(
      'http://api-agent-gateway:8000/subjects/list',
      { headers: { Authorization: req.headers.authorization } }
    );

    const subject = subjectResponse.data.find(s => s._id === subjectId && s.userId === userId);
    if (!subject) {
      return res.status(404).json({ error: `Không tìm thấy môn học với ID ${subjectId} hoặc bạn không có quyền truy cập.` });
    }

    // Kiểm tra chương nếu có
    if (chapterId) {
      const chapter = subject.chapters.find(c => c._id.toString() === chapterId && c.subjectId.toString() === subjectId);
      if (!chapter) {
        return res.status(404).json({ error: `Không tìm thấy chương với ID ${chapterId}.` });
      }
    }

    // Tìm bài tập dựa trên exerciseId từ answers
    const exerciseIds = answers.map(ans => ans.exerciseId);
    const exercises = await Exercise.find({
      _id: { $in: exerciseIds },
      subjectId,
      chapterId: chapterId || { $exists: false },
    }).lean();

    if (exercises.length !== answers.length) {
      return res.status(400).json({ error: 'Một hoặc nhiều exerciseId không hợp lệ hoặc không thuộc môn học/chương này.' });
    }

    // Tìm existing ExerciseResult for this chapter/subject
    let exerciseResult = await ExerciseResult.findOne({ userId, subjectId, chapterId });

    if (isReattempt) {
      if (!exerciseResult) {
        return res.status(400).json({ error: 'No previous result found for reattempt.' });
      }
    } else {
      if (exerciseResult && exerciseResult.attempts.length > 0) {
        return res.status(400).json({ error: 'Use reattempt route for subsequent submissions.' });
      }
      if (!exerciseResult) {
        exerciseResult = new ExerciseResult({ userId, subjectId, chapterId });
      }
    }

    // Xử lý file upload nếu có
    let fileUrl = null;
    let fileType = null;
    let extractedAnswers = [];
    if (req.file) {
      try {
        const { fileUrl: uploadedFileUrl, fileType: uploadedFileType } = await uploadFile(req.file);
        fileUrl = uploadedFileUrl;
        fileType = uploadedFileType;

        let extractedContent;
        switch (fileType) {
          case 'pdf':
            extractedContent = await extractPDF(req.file.buffer);
            break;
          case 'doc':
          case 'docx':
            extractedContent = await extractWord(req.file.buffer);
            break;
          case 'txt':
            extractedContent = await extractText(req.file.buffer);
            break;
          default:
            return res.status(400).json({ error: 'Loại file không được hỗ trợ.' });
        }

        if (!extractedContent) {
          return res.status(400).json({ error: 'Không thể trích xuất nội dung từ file.' });
        }

        // Phân tách nội dung file thành các đáp án
        const answerLines = extractedContent.split('\n').filter(line => line.trim().startsWith('Câu '));
        extractedAnswers = answerLines.map((line, index) => {
          const match = line.match(/Câu (\d+): (.+)/);
          if (match) {
            const questionNumber = parseInt(match[1]) - 1;
            if (questionNumber >= 0 && questionNumber < exercises.length) {
              return { exerciseId: exercises[questionNumber]._id.toString(), answer: match[2].trim() };
            }
          }
          return null;
        }).filter(item => item !== null);

        if (extractedAnswers.length === 0) {
          return res.status(400).json({ error: 'File không chứa đáp án hợp lệ theo định dạng "Câu <số>: <đáp án>".' });
        }
      } catch (fileError) {
        console.error('[EXERCISE-SERVICE] ❌ Lỗi khi xử lý file:', fileError.message);
        return res.status(500).json({ error: 'Lỗi khi xử lý file.', detail: fileError.message });
      }
    } else if (!answers || !Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({ error: 'Thiếu answers hoặc file không chứa đáp án hợp lệ.' });
    }

    // Kết hợp đáp án từ answers (nếu có) và extractedAnswers (từ file)
    const finalAnswers = req.file ? extractedAnswers : answers;

    // Tạo prompt cho các câu hỏi được gửi
    const questionsAndAnswers = exercises.map((ex) => {
      const ans = finalAnswers.find(a => a.exerciseId === ex._id.toString()) || { answer: '' };
      return {
        question: ex.question,
        options: ex.type === 'multiple-choice' ? ex.options : [],
        correctAnswer: ex.type === 'multiple-choice' ? ex.correctAnswer : '',
        userAnswer: ans.answer,
        type: ex.type,
      };
    });

    const prompt = `
      Bạn là trợ lý học tập. Chấm điểm một bộ câu hỏi dựa trên các thông tin sau:
      ${questionsAndAnswers.map((qa, idx) => `
        Câu ${idx + 1} (loại ${qa.type}):
        - Câu hỏi: ${qa.question}
        ${qa.options.length > 0 ? `- Các phương án: ${qa.options.join(', ')}` : ''}
        ${qa.options.length > 0 ? `- Đáp án đúng: ${qa.correctAnswer}` : ''}
        - Đáp án của người dùng: ${qa.userAnswer}
      `).join('\n')}
      Đối với trắc nghiệm, kiểm tra chính xác userAnswer có khớp correctAnswer không.
      Đối với tự luận, đánh giá xem đáp án có đúng và đầy đủ không dựa trên kiến thức chung.
      Trả về kết quả dưới dạng JSON:
      - "results": mảng các object { "isCorrect": boolean, "feedback": string } cho từng câu hỏi theo thứ tự.
      Chỉ trả về JSON object duy nhất.
    `;

    console.log('[EXERCISE-SERVICE] 📤 Sending prompt to DeepSeek:', prompt);

    // Ghi log prompt đầy đủ vào file
    try {
      await fs.appendFile(
        path.join(logDir, 'prompt.log'),
        `[${new Date().toISOString()}] Prompt:\n${prompt}\n\n`
      );
    } catch (logErr) {
      console.error('[EXERCISE-SERVICE] Lỗi khi ghi log prompt:', logErr.message);
    }

    // Gọi API DeepSeek
    const aiResponse = await axios.post(
      'http://api-agent-gateway:8000/ai/ask',
      { prompt },
      { headers: { Authorization: req.headers.authorization } }
    );

    // Xử lý phản hồi từ AI
    let result;
    try {
      const reply = aiResponse.data?.reply || '';
      const match = reply.match(/```json\s*([\s\S]*?)\s*```/i);
      if (!match || !match[1]) {
        return res.status(500).json({ error: 'Phản hồi từ AI không chứa JSON hợp lệ.' });
      }
      result = JSON.parse(match[1]);

      // Kiểm tra định dạng result
      if (!Array.isArray(result.results) || result.results.length !== exercises.length) {
        return res.status(500).json({ error: 'Dữ liệu chấm điểm từ AI không hợp lệ.' });
      }
    } catch (parseError) {
      console.error('[EXERCISE-SERVICE] ❌ JSON parse error:', parseError.message);
      return res.status(500).json({ error: 'Lỗi khi parse JSON từ AI.', detail: parseError.message });
    }

    // Tính score dùng helper
    const score = calculateScore(result.results, exercises.length);

    // Tạo attempt mới
    const newAttempt = {
      answers: finalAnswers.map((ans) => ({
        exerciseId: ans.exerciseId,
        answer: ans.answer,
      })),
      score,
      correctAnswers: exercises.map((ex) => ({
        exerciseId: ex._id,
        correctAnswer: ex.type === 'multiple-choice' ? ex.correctAnswer : null,
      })),
      timestamp: new Date(),
    };

    // Thêm feedbacks vào Submission per question
    const submissions = [];
    for (let i = 0; i < exercises.length; i++) {
      const exercise = exercises[i];
      const ans = finalAnswers.find(a => a.exerciseId === exercise._id.toString()) || { exerciseId: exercise._id.toString(), answer: '' };
      const feedback = result.results[i].feedback || 'Không có phản hồi.';
      const isCorrect = result.results[i].isCorrect;

      const submission = await Submission.create({
        userId,
        exerciseId: ans.exerciseId,
        answer: ans.answer,
        fileUrl: req.file ? fileUrl : null,
        fileType: req.file ? fileType : null,
        feedback,
        submittedAt: new Date(),
      });
      submissions.push(submission);
    }

    // Append attempt và save
    exerciseResult.attempts.push(newAttempt);
    await exerciseResult.save();

    // Check và trigger update progress nếu score >70% và first successful
    const successfulAttempts = exerciseResult.attempts.filter(a => a.score > 70);
    if (score > 70 && successfulAttempts.length === 1) {
      try {
        await axios.post(
          `http://api-agent-gateway:8000/progress/analyze/${subjectId}`,
          {},
          { headers: { Authorization: req.headers.authorization } }
        );
        console.log('[EXERCISE-SERVICE] Triggered progress analyze for subject:', subjectId);
      } catch (triggerErr) {
        console.error('[EXERCISE-SERVICE] Error triggering progress analyze:', triggerErr.message);
        // Không error response, chỉ log
      }
    }

    res.status(201).json({
      message: isReattempt ? 'Reattempt submitted successfully.' : 'Submitted successfully.',
      score,
      submissions,
      attemptCount: exerciseResult.attempts.length,
    });
  } catch (err) {
    console.error('[EXERCISE-SERVICE] ❌ Error in submit:', err.message);
    res.status(500).json({ error: 'Submit failed.', detail: err.message });
  }
};

exports.submitExercise = async (req, res) => {
  await handleSubmit(req, res, false);
};

exports.submitReattempt = async (req, res) => {
  await handleSubmit(req, res, true);
};