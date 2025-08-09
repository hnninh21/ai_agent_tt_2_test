import { useState, useEffect } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import axios from '../../api/axiosClient';
import ChatMessage from '../../components/ChatMessage';
import { FaSpinner, FaPlus, FaTrash } from 'react-icons/fa';
import '../../styles/ChatPage.css';

export default function ChatPage() {
  const { state } = useLocation();
  const { subjectId: urlSubjectId } = useParams();
  const [searchParams] = useSearchParams();
  const planContext = state?.planContext;
  const initialSubjectId = urlSubjectId || planContext?.subjectId || 'general';
  const initialSessionId = searchParams.get('sessionId');

  const [histories, setHistories] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState(initialSessionId);
  const [selectedSubjectId, setSelectedSubjectId] = useState(initialSubjectId);
  const [messages, setMessages] = useState([
    { sender: 'ai', text: `Chào bạn! Nhập câu hỏi để bắt đầu chat hoặc chọn một cuộc hội thoại từ sidebar.` }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Fetch danh sách các phiên chat
  useEffect(() => {
    const fetchHistories = async () => {
      try {
        const res = await axios.get('/chat/histories');
        const formatted = res.data.map(hist => ({
          ...hist,
          subjectId: hist.subjectId || 'general',
          subjectName: hist.subjectName || 'General',
          sessionId: hist.sessionId
        }));
        setHistories(formatted);
        console.log('Fetched histories:', formatted);

        // Nếu có initialSessionId, sử dụng nó
        if (initialSessionId) {
          setSelectedSessionId(initialSessionId);
        } else {
          // Chọn phiên chat gần nhất cho subjectId
          const recentSession = formatted
            .filter(hist => hist.subjectId === initialSubjectId)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
          if (recentSession) {
            setSelectedSessionId(recentSession.sessionId);
          } else {
            setMessages([{ sender: 'ai', text: 'Chưa có phiên chat nào. Nhấn "Tạo Cuộc Chat Mới" để bắt đầu.' }]);
          }
        }
      } catch (err) {
        console.error('Lỗi khi lấy danh sách cuộc hội thoại:', err);
        setError('Không thể tải danh sách cuộc hội thoại.');
      }
    };
    fetchHistories();
  }, [initialSubjectId, initialSessionId]);

  // Fetch lịch sử chat khi selectedSessionId thay đổi
  useEffect(() => {
    if (selectedSessionId) {
      console.log('Loading history for sessionId:', selectedSessionId);
      const fetchHistory = async () => {
        setLoading(true);
        try {
          const res = await axios.get(`/chat/history/session/${selectedSessionId}`);
          setMessages(res.data.length > 0 ? res.data : [{ sender: 'ai', text: 'Bắt đầu cuộc chat mới!' }]);
        } catch (err) {
          console.error('Lỗi khi lấy lịch sử chat:', err.response?.data || err.message);
          setMessages([{ sender: 'ai', text: '❌ Lỗi khi tải lịch sử chat.' }]);
          setError('Không thể tải lịch sử chat.');
        } finally {
          setLoading(false);
        }
      };
      fetchHistory();
    }
  }, [selectedSessionId]);

  const handleNewChatSession = async () => {
    try {
      const res = await axios.post('/chat/new-session', {
        subjectId: selectedSubjectId === 'general' ? null : selectedSubjectId
      });
      setSelectedSessionId(res.data.sessionId);
      setMessages([{ sender: 'ai', text: 'Bắt đầu cuộc chat mới!' }]);
      const historiesRes = await axios.get('/chat/histories');
      setHistories(historiesRes.data.map(hist => ({
        ...hist,
        subjectId: hist.subjectId || 'general',
        subjectName: hist.subjectName || 'General',
        sessionId: hist.sessionId
      })));
      setError('');
    } catch (err) {
      console.error('Lỗi khi tạo phiên chat mới:', err);
      setError('Không thể tạo phiên chat mới.');
    }
  };

  const handleDeleteChatSession = async (sessionId) => {
    if (!window.confirm('Bạn có chắc muốn xóa phiên chat này?')) return;
    try {
      await axios.delete(`/chat/delete-session/${sessionId}`);
      setHistories(histories.filter(hist => hist.sessionId !== sessionId));
      if (selectedSessionId === sessionId) {
        setSelectedSessionId(null);
        setMessages([{ sender: 'ai', text: 'Chọn hoặc tạo một phiên chat mới.' }]);
      }
      setError('');
    } catch (err) {
      console.error('Lỗi khi xóa phiên chat:', err);
      setError('Không thể xóa phiên chat.');
    }
  };

  const handleSend = async () => {
    if (!input.trim() || !selectedSessionId) return;

    const userMsg = { sender: 'user', text: input };
    let newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setLoading(true);

    try {
      const recent5 = newMessages.slice(-5);
      const historyContext = recent5.slice(0, -1).map(msg => `${msg.sender.toUpperCase()}: ${msg.text}`).join('\n\n');
      const fullPrompt = historyContext ? `${historyContext}\n\nUser: ${input}` : `User: ${input}`;

      const adjustedPlanContext = {
        subjectId: selectedSubjectId === 'general' ? null : selectedSubjectId,
        subject: planContext?.subject || 'Không xác định',
        goalDescription: planContext?.goalDescription || '',
        suggestedResources: planContext?.suggestedResources || ''
      };
      if (planContext?.chapterName) {
        adjustedPlanContext.goalDescription += ` (Chương: ${planContext.chapterName})`;
      }

      const res = await axios.post('/chat', {
        message: fullPrompt,
        planContext: adjustedPlanContext,
        sessionId: selectedSessionId
      });

      const aiReply = res.data.answer || 'Mình chưa hiểu rõ câu hỏi, bạn có thể diễn đạt lại không?';
      newMessages = [...newMessages, { sender: 'ai', text: aiReply }];
      setMessages(newMessages);

      if (newMessages.length > 5) {
        await axios.post('/chat/summarize', { sessionId: selectedSessionId });
        const historyRes = await axios.get(`/chat/history/session/${selectedSessionId}`);
        setMessages(historyRes.data);
        const historiesRes = await axios.get('/chat/histories');
        setHistories(historiesRes.data.map(hist => ({
          ...hist,
          subjectId: hist.subjectId || 'general',
          subjectName: hist.subjectName || 'General',
          sessionId: hist.sessionId
        })));
      }
      setError('');
    } catch (err) {
      newMessages = [...newMessages, { sender: 'ai', text: '❌ Lỗi khi gửi yêu cầu đến AI.' }];
      setMessages(newMessages);
      setError('Không thể gửi tin nhắn đến AI.');
    } finally {
      setLoading(false);
      setInput('');
    }
  };

  return (
    <div className="chat-page-container">
      <div className="chat-sidebar">
        <h3>Danh sách cuộc hội thoại</h3>
        <button
          onClick={handleNewChatSession}
          className="new-chat-button"
        >
          <FaPlus /> Tạo Cuộc Chat Mới
        </button>
        {error && <div className="error-message">{error}</div>}
        {histories.length === 0 ? (
          <p>Chưa có cuộc hội thoại nào.</p>
        ) : (
          <ul>
            {histories
              .filter(hist => hist.subjectId === selectedSubjectId)
              .map((hist) => (
                <li
                  key={hist.sessionId}
                  className={`sidebar-item ${selectedSessionId === hist.sessionId ? 'active' : ''}`}
                >
                  <div
                    className="sidebar-item-content"
                    onClick={() => {
                      console.log('Selected session:', hist.sessionId);
                      setSelectedSessionId(hist.sessionId);
                    }}
                  >
                    <strong>Môn: {hist.subjectName}</strong> (Tạo: {hist.createdAt})
                    <p>{hist.summary.slice(0, 50)}... ({hist.messageCount} tin nhắn)</p>
                  </div>
                  <button
                    onClick={() => handleDeleteChatSession(hist.sessionId)}
                    className="delete-chat-button"
                  >
                    <FaTrash />
                  </button>
                </li>
              ))}
          </ul>
        )}
      </div>

      <div className="chat-main">
        <h2 className="chat-page-title">
          💬 Học với AI: {planContext?.subject || 'Môn học'}{planContext?.chapterName ? ` - Chương: ${planContext.chapterName}` : ''}
        </h2>
        <p className="chat-page-goal">
          <strong>Mục tiêu:</strong> {planContext?.goalDescription || 'Chưa có mục tiêu cụ thể'}
        </p>

        <div className="chat-messages-container">
          {messages.map((msg, idx) => (
            <ChatMessage key={idx} sender={msg.sender} text={msg.text} />
          ))}
          {loading && (
            <div className="chat-loading">
              <FaSpinner className="spinner" />
              <em>AI đang trả lời...</em>
            </div>
          )}
        </div>

        <div className="chat-input-container">
          <input
            type="text"
            placeholder="Nhập câu hỏi về kiến thức hoặc bài tập..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="chat-input"
            disabled={loading || !selectedSessionId}
          />
          <button
            onClick={handleSend}
            disabled={loading || !selectedSessionId}
            className="chat-send-button"
          >
            {loading ? <FaSpinner className="spinner" /> : 'Gửi'}
          </button>
        </div>
      </div>
    </div>
  );
}