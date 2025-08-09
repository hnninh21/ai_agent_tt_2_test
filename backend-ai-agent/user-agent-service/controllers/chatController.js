const ChatHistory = require('../models/ChatHistory');
const axios = require('axios');
const mongoose = require('mongoose');

const chat = async (req, res) => {
  try {
    const { message, planContext, sessionId } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    if (!message) {
      return res.status(400).json({ error: 'Thiếu câu hỏi đầu vào.' });
    }

    if (!sessionId) {
      return res.status(400).json({ error: 'Thiếu sessionId.' });
    }

    const contextPrompt = planContext
      ? `
        Ngữ cảnh học tập:
        - Môn: ${planContext.subject}
        - Mục tiêu: ${planContext.goalDescription}
        - Gợi ý học liệu: ${planContext.suggestedResources || 'Không có'}
        Học sinh hỏi: ${message}
        Trả lời rõ ràng, dễ hiểu bằng tiếng Việt.
      `
      : `
        Giả sử bạn là trợ lý học tập, trả lời câu hỏi sau bằng tiếng Việt:
        ${message}
      `;

    console.log('[USER-SERVICE] 📤 Sending prompt to DeepSeek:', contextPrompt);

    const aiResponse = await axios.post(
      'http://api-agent-gateway:8000/ai/ask',
      { prompt: contextPrompt },
      { headers: { Authorization: req.headers.authorization } }
    );

    const result = aiResponse.data?.reply || '';

    console.log('[USER-SERVICE] 📥 DeepSeek response:', result);

    const chatHistory = await ChatHistory.findOneAndUpdate(
      { userId, sessionId },
      {
        $push: {
          messages: [
            { sender: 'user', text: message, timestamp: new Date() },
            { sender: 'ai', text: result, timestamp: new Date() },
          ],
        },
        $set: { subjectId: planContext?.subjectId || null }
      },
      { new: true, upsert: true }
    );

    res.json({ answer: result, chatId: chatHistory._id, sessionId });
  } catch (err) {
    console.error('[USER-SERVICE] ❌ chat error:', err.message);
    res.status(500).json({ error: 'Chat failed', detail: err.message });
  }
};

const getChatHistory = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    if (!sessionId) {
      return res.status(400).json({ error: 'Thiếu sessionId.' });
    }

    const chatHistory = await ChatHistory.findOne({ userId, sessionId });
    if (!chatHistory) {
      return res.json([]);
    }

    res.json(chatHistory.messages);
  } catch (err) {
    console.error('[USER-SERVICE] ❌ getChatHistory error:', err.message);
    res.status(500).json({ error: 'Không thể lấy lịch sử chat.', detail: err.message });
  }
};

const getAllChatHistories = async (req, res) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    const histories = await ChatHistory.find({ userId })
      .select('sessionId subjectId summary messages createdAt')
      .sort({ createdAt: -1 });
    const subjectsRes = await axios.get('http://subject-agent-service:6006/list', {
      headers: { Authorization: req.headers.authorization },
      params: { userId }
    });
    const subjects = subjectsRes.data.reduce((map, subj) => {
      map[subj._id] = subj.name;
      return map;
    }, {});

    const formattedHistories = histories.map((hist) => ({
      sessionId: hist.sessionId,
      subjectId: hist.subjectId ? hist.subjectId.toString() : 'general',
      subjectName: hist.subjectId && subjects[hist.subjectId] ? subjects[hist.subjectId] : 'General',
      summary: hist.summary || 'Chưa có tóm tắt',
      messageCount: hist.messages.length,
      createdAt: hist.createdAt.toLocaleDateString('vi-VN'),
    }));

    res.json(formattedHistories);
  } catch (err) {
    console.error('[USER-SERVICE] ❌ getAllChatHistories error:', err.message);
    res.status(500).json({ error: 'Không thể lấy danh sách cuộc hội thoại.', detail: err.message });
  }
};

const summarizeChat = async (req, res) => {
  try {
    const { sessionId } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    if (!sessionId) {
      return res.status(400).json({ error: 'Thiếu sessionId.' });
    }

    const chatHistory = await ChatHistory.findOne({ userId, sessionId });
    if (!chatHistory || !chatHistory.messages.length) {
      return res.json({ summary: '' });
    }

    const recentMessages = chatHistory.messages.slice(-5);
    const messagesText = recentMessages
      .map(msg => `${msg.sender === 'user' ? 'Học sinh' : 'AI'}: ${msg.text}`)
      .join('\n');

    const prompt = `
      Tóm tắt 5 tin nhắn gần nhất sau thành 1 câu bằng tiếng Việt:
      ${messagesText}
    `;

    console.log('[USER-SERVICE] 📤 Sending prompt to DeepSeek:', prompt);

    const aiResponse = await axios.post(
      'http://api-agent-gateway:8000/ai/ask',
      { prompt },
      { headers: { Authorization: req.headers.authorization } }
    );

    const result = aiResponse.data?.reply || '';

    console.log('[USER-SERVICE] 📥 DeepSeek response:', result);

    await ChatHistory.findOneAndUpdate(
      { userId, sessionId },
      { summary: result },
      { new: true }
    );

    res.json({ summary: result });
  } catch (err) {
    console.error('[USER-SERVICE] ❌ summarizeChat error:', err.message);
    res.status(500).json({ error: 'Không thể tóm tắt chat.', detail: err.message });
  }
};

const createChatSession = async (req, res) => {
  try {
    const { subjectId } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    const sessionId = new mongoose.Types.ObjectId().toString();
    const chatHistory = await ChatHistory.create({
      userId,
      subjectId: subjectId || null,
      sessionId,
      messages: [],
      summary: ''
    });

    res.json({ sessionId: chatHistory.sessionId });
  } catch (err) {
    console.error('[USER-SERVICE] ❌ createChatSession error:', err.message);
    res.status(500).json({ error: 'Không thể tạo phiên chat mới.', detail: err.message });
  }
};

const deleteChatSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user?.userId;

    console.log('[USER-SERVICE] Deleting session:', { userId, sessionId }); // Debug log

    if (!userId) {
      return res.status(401).json({ error: 'Không tìm thấy userId. Vui lòng đăng nhập.' });
    }

    if (!sessionId) {
      return res.status(400).json({ error: 'Thiếu sessionId.' });
    }

    const chatHistory = await ChatHistory.findOneAndDelete({ userId, sessionId });
    if (!chatHistory) {
      console.log('[USER-SERVICE] Session not found:', { userId, sessionId });
      return res.status(404).json({ error: 'Không tìm thấy phiên chat.' });
    }

    console.log('[USER-SERVICE] Session deleted:', chatHistory);
    res.json({ message: 'Xóa phiên chat thành công.' });
  } catch (err) {
    console.error('[USER-SERVICE] ❌ deleteChatSession error:', err.message);
    res.status(500).json({ error: 'Không thể xóa phiên chat.', detail: err.message });
  }
};

module.exports = { chat, getChatHistory, getAllChatHistories, summarizeChat, createChatSession, deleteChatSession };