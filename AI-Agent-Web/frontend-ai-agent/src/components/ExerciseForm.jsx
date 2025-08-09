import React, { useState, useEffect } from 'react';
import { FaSpinner, FaExclamationTriangle } from 'react-icons/fa';
import axios from '../api/axiosClient';
import ChatMessage from './ChatMessage';
import '../styles/ExerciseForm.css';

export default function ExerciseForm({ exercises, subjectId, chapterId, disabled, onSubmit }) {
  const [answers, setAnswers] = useState(
    exercises.map(() => ({ answer: '', type: '' }))
  );
  const [attempts, setAttempts] = useState([]);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [latestScore, setLatestScore] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');

  // Fetch previous attempts on mount
  useEffect(() => {
    if (chapterId) {
      const fetchAttempts = async () => {
        try {
          const response = await axios.get('/exercises/results', {
            params: { chapterId },
          });
          const result = response.data.find(r => r.chapterId === chapterId);
          if (result) {
            setAttempts(result.attempts || []);
            setHasSubmitted(result.attempts.length > 0);
            if (result.attempts.length > 0) {
              setLatestScore(result.attempts[result.attempts.length - 1].score);
            }
          }
        } catch (err) {
          setError('Lỗi khi tải kết quả trước: ' + (err.response?.data?.error || err.message));
        }
      };
      fetchAttempts();
    }
  }, [chapterId]);

  const handleAnswerChange = (index, value, type) => {
    const newAnswers = [...answers];
    newAnswers[index] = { answer: value, type };
    setAnswers(newAnswers);
  };

  // Helper function for submit (DRY for normal and reattempt)
  const submitAnswers = async (isReattempt) => {
    setLoading(true);
    setError('');
    setWarning('');
    try {
      // Thêm exerciseId vào answers
      const answersWithId = answers.map((ans, index) => ({
        ...ans,
        exerciseId: exercises[index]._id,
      }));

      const response = await onSubmit(answersWithId, isReattempt);

      const newScore = response.score;
      setLatestScore(newScore);
      setHasSubmitted(true);

      if (newScore < 70) {
        setWarning('Bạn nên làm lại để cải thiện điểm số!');
      }

      // Trigger progress analyze
      await axios.post(`/progress/analyze/${subjectId}`);

      // Reset answers for next attempt
      setAnswers(exercises.map(() => ({ answer: '', type: '' })));
    } catch (err) {
      setError('Lỗi khi nộp bài: ' + (err.response?.data?.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await submitAnswers(hasSubmitted);
  };

  const handleReattempt = async () => {
    await submitAnswers(true);
  };

  return (
    <div className="exercise-form-container">
      {error && <div className="error-message text-red-500 mb-4">{error}</div>}
      {hasSubmitted && latestScore !== null && (
        <ChatMessage sender="ai" text={`Điểm số lần nộp gần nhất: ${latestScore}%`} />
      )}
      {warning && (
        <div className="warning-message text-yellow-500 mb-4 flex items-center">
          <FaExclamationTriangle className="mr-2" /> {warning}
        </div>
      )}
      <form onSubmit={handleSubmit} className="exercise-form mb-6">
        {exercises.map((exercise, index) => (
          <div key={index} className="exercise-item mb-4 p-4 border rounded">
            <h3 className="text-lg font-semibold mb-2">{exercise.question}</h3>
            {exercise.type === 'multiple-choice' ? (
              <div className="mt-2">
                {exercise.options.map((option, optIndex) => (
                  <label key={optIndex} className="block mb-1">
                    <input
                      type="radio"
                      name={`question-${index}`}
                      value={option}
                      onChange={(e) =>
                        handleAnswerChange(index, e.target.value, 'multiple-choice')
                      }
                      className="mr-2"
                      disabled={disabled || loading}
                    />
                    {option}
                  </label>
                ))}
              </div>
            ) : (
              <textarea
                value={answers[index]?.answer || ''}
                onChange={(e) =>
                  handleAnswerChange(index, e.target.value, 'text')
                }
                placeholder="Nhập câu trả lời..."
                className="border p-2 w-full mt-2 rounded"
                disabled={disabled || loading}
              />
            )}
          </div>
        ))}
        <button
          type="submit"
          disabled={disabled || loading}
          className="submit-button bg-green-500 text-white p-2 rounded hover:bg-green-600 disabled:bg-gray-400"
        >
          {loading ? <FaSpinner className="spinner inline mr-2" /> : null}
          Nộp bài
        </button>
      </form>
      {hasSubmitted && (
        <button
          onClick={handleReattempt}
          disabled={loading}
          className="reattempt-button bg-orange-500 text-white p-2 rounded hover:bg-orange-600 disabled:bg-gray-400 mt-4"
        >
          {loading ? <FaSpinner className="spinner inline mr-2" /> : null}
        </button>
      )}
    </div>
  );
}