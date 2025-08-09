const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const { chat, getChatHistory, summarizeChat, getAllChatHistories, createChatSession, deleteChatSession } = require('../controllers/chatController');

router.post('/', auth, chat);
router.get('/history/session/:sessionId', auth, getChatHistory);
router.post('/summarize', auth, summarizeChat);
router.get('/histories', auth, getAllChatHistories);
router.post('/new-session', auth, createChatSession);
router.delete('/delete-session/:sessionId', auth, deleteChatSession);

module.exports = router;