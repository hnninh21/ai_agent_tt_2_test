import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from '../api/axiosClient';
import ExerciseForm from '../components/ExerciseForm';
import { FaSpinner, FaCheckCircle } from 'react-icons/fa';
import '../styles/ExercisesPage.css';

export default function MultipleChoicePage() {
  const [exercises, setExercises] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [recentSubmissions, setRecentSubmissions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [showAnswers, setShowAnswers] = useState(false);
  const location = useLocation();

  // Fetch data with query params
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const subjectId = params.get('subjectId');
    const chapterId = params.get('chapterId');

    if (!subjectId || !chapterId) {
      setError('Thiếu subjectId hoặc chapterId trong URL.');
      return;
    }

    const fetchData = async () => {
      setLoading(true);
      try {
        const exResponse = await axios.get(`/exercises/${subjectId}/${chapterId}`);
        const filteredEx = exResponse.data.filter(ex => ex.type === 'multiple-choice');
        setExercises(filteredEx);

        const subResponse = await axios.get('/exercises/submissions', {
          params: { subjectId, chapterId },
        });
        setSubmissions(subResponse.data);
        setRecentSubmissions([]); // Reset recent submissions on page load
        setShowAnswers(false); // Reset show answers on page load
      } catch (err) {
        setError('Lỗi khi tải dữ liệu: ' + (err.response?.data?.error || err.message));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [location.search]);

  const handleSubmitAnswers = async (answers, isReattempt = false) => {
    setLoading(true);
    setError('');
    setFeedback(null);
    setShowAnswers(false);
    const params = new URLSearchParams(location.search);
    const subjectId = params.get('subjectId');
    const chapterId = params.get('chapterId');

    if (!subjectId || !chapterId) {
      setError('Thiếu subjectId hoặc chapterId trong URL.');
      setLoading(false);
      return;
    }

    try {
      const endpoint = isReattempt ? '/exercises/submit-reattempt' : '/exercises/submit';
      const response = await axios.post(endpoint, {
        subjectId,
        chapterId,
        answers,
      });
      const newFeedback = {
        score: response.data.score,
        submissions: response.data.submissions,
      };
      setFeedback(newFeedback);
      setRecentSubmissions(response.data.submissions);
      return newFeedback;
    } catch (err) {
      setError('Lỗi khi nộp bài: ' + (err.response?.data?.error || err.message));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Filter exercises
  const doneIds = submissions.map(sub => sub.exerciseId.toString());
  const undone = exercises.filter(ex => !doneIds.includes(ex._id.toString()));
  const done = exercises.filter(ex => doneIds.includes(ex._id.toString())).map(ex => {
    const sub = submissions.find(s => s.exerciseId.toString() === ex._id.toString());
    return { ...ex, submission: sub };
  });

  return (
    <div className="exercises-page-container p-4">
      <h1 className="text-2xl font-bold mb-4">Trắc Nghiệm</h1>

      {error && <div className="error-message text-red-500 mb-4">{error}</div>}

      {loading ? (
        <FaSpinner className="spinner" />
      ) : (
        <>
          {/* Chưa Làm */}
          <div className="mb-8">
            <h2 className="text-xl font-bold mb-4">Chưa Làm ({undone.length})</h2>
            {undone.length > 0 ? (
              <ExerciseForm
                exercises={undone}
                subjectId={new URLSearchParams(location.search).get('subjectId')}
                chapterId={new URLSearchParams(location.search).get('chapterId')}
                disabled={loading}
                onSubmit={handleSubmitAnswers}
              />
            ) : (
              <p>Không có bài tập chưa làm.</p>
            )}
          </div>

          {/* Đã Làm (chỉ hiển thị khi không có recent submissions) */}
          {!recentSubmissions.length && (
            <div>
              <h2 className="text-xl font-bold mb-4">Đã Làm ({done.length})</h2>
              {done.map((ex, idx) => (
                <div key={idx} className="mb-4 p-4 border rounded bg-gray-100">
                  <h3 className="text-lg font-semibold">{ex.question}</h3>
                  <p><strong>Câu trả lời:</strong> {ex.submission.answer}</p>
                  <p><strong>Phản hồi:</strong> {ex.submission.feedback}</p>
                  <FaCheckCircle className="text-green-500" />
                </div>
              ))}
            </div>
          )}

          {/* Kết quả của lần nộp vừa rồi */}
          {feedback && (
            <div className="mt-6 p-4 border rounded bg-gray-50">
              <h2 className="text-xl font-semibold mb-2">Kết Quả</h2>
              <p><strong>Điểm số:</strong> {feedback.score}%</p>
              {feedback.score < 70 ? (
                <>
                  <p className="text-yellow-500">Bạn nên làm lại để cải thiện điểm số!</p>
                  <button
                    onClick={() => setShowAnswers(true)}
                    className="view-answers-button bg-blue-500 text-white p-2 rounded hover:bg-blue-600 mt-2"
                  >
                    Xem Đáp Án
                  </button>
                </>
              ) : (
                <>
                  <p><strong>Chi tiết:</strong> {recentSubmissions.length} câu trả lời đã nộp</p>
                  {recentSubmissions.map((sub, idx) => {
                    const ex = exercises.find(e => e._id.toString() === sub.exerciseId.toString());
                    return (
                      <div key={idx} className="mb-2">
                        <p><strong>Câu hỏi:</strong> {ex?.question || 'Không xác định'}</p>
                        <p><strong>Câu trả lời:</strong> {sub.answer}</p>
                        <p><strong>Phản hồi:</strong> {sub.feedback}</p>
                      </div>
                    );
                  })}
                </>
              )}
              {feedback.score < 70 && showAnswers && (
                <>
                  <p><strong>Chi tiết:</strong> {recentSubmissions.length} câu trả lời đã nộp</p>
                  {recentSubmissions.map((sub, idx) => {
                    const ex = exercises.find(e => e._id.toString() === sub.exerciseId.toString());
                    return (
                      <div key={idx} className="mb-2">
                        <p><strong>Câu hỏi:</strong> {ex?.question || 'Không xác định'}</p>
                        <p><strong>Câu trả lời:</strong> {sub.answer}</p>
                        <p><strong>Phản hồi:</strong> {sub.feedback}</p>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}