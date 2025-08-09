import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import axios from '../api/axiosClient';
import { FaSpinner } from 'react-icons/fa';
import '../styles/ExercisesPage.css';

export default function ExercisesPage() {
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedChapterId, setSelectedChapterId] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [numQuestions, setNumQuestions] = useState(5); // Mặc định 5 câu hỏi
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  // Fetch subjects on mount
  useEffect(() => {
    const fetchSubjects = async () => {
      try {
        const response = await axios.get('/subjects/list');
        setSubjects(response.data);
      } catch (err) {
        setError('Lỗi khi tải danh sách môn học: ' + (err.response?.data?.error || err.message));
      }
    };
    fetchSubjects();
  }, []);

  // Fetch chapters when subject changes
  useEffect(() => {
    if (selectedSubjectId) {
      const fetchChapters = async () => {
        try {
          const response = await axios.get(`/subjects/${selectedSubjectId}`);
          setChapters(response.data.chapters || []);
        } catch (err) {
          setError('Lỗi khi tải danh sách chương: ' + (err.response?.data?.error || err.message));
        }
      };
      fetchChapters();
    } else {
      setChapters([]);
      setSelectedChapterId('');
      setSelectedType('');
      setNumQuestions(5);
    }
  }, [selectedSubjectId]);

  // Handle query params on mount to auto-set subject and chapter
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const subjectId = params.get('subjectId');
    const chapterId = params.get('chapterId');
    if (subjectId) {
      setSelectedSubjectId(subjectId);
    }
    if (chapterId) {
      setSelectedChapterId(chapterId);
    }
  }, [location.search]);

  // Generate exercises
  const handleGenerateExercises = async () => {
    if (!selectedSubjectId || !selectedChapterId || !selectedType || !numQuestions) {
      setError('Vui lòng chọn môn học, chương, loại bài tập và số lượng câu hỏi!');
      return;
    }
    if (numQuestions < 1 || numQuestions > 50) {
      setError('Số lượng câu hỏi phải từ 1 đến 50!');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await axios.post('/exercises/generate', {
        subjectId: selectedSubjectId,
        chapterId: selectedChapterId,
        type: selectedType,
        numQuestions, // Thêm số lượng câu hỏi
      });
      // Redirect to appropriate page based on type
      const targetPage = selectedType === 'multiple-choice' ? '/exercises/multiple-choice' : '/exercises/essay';
      navigate(`${targetPage}?subjectId=${selectedSubjectId}&chapterId=${selectedChapterId}`);
    } catch (err) {
      setError('Lỗi khi tạo bài tập: ' + (err.response?.data?.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  // Chat integration
  const handleChatAboutExercise = () => {
    if (!selectedSubjectId || !selectedChapterId) {
      setError('Vui lòng chọn môn học và chương!');
      return;
    }
    const subjectName = subjects.find((s) => s._id === selectedSubjectId)?.name || 'Không xác định';
    const chapterName = chapters.find((c) => c._id === selectedChapterId)?.name || 'Không xác định';
    navigate(`/chat/${selectedSubjectId}`, {
      state: {
        planContext: {
          subjectId: selectedSubjectId,
          chapterId: selectedChapterId,
          subject: subjectName,
          chapterName: chapterName,
          goalDescription: `Hỏi về bài tập hoặc kiến thức liên quan đến chương ${chapterName}`,
          suggestedResources: '',
        },
      },
    });
  };

  return (
    <div className="exercises-page-container p-4">
      <h1 className="text-2xl font-bold mb-4">📚 Bài Tập</h1>
      {/* Subject, Chapter, Type, and Number of Questions Selection */}
      <div className="mb-6">
        <h2 className="text-xl mb-2">Chọn Môn Học, Chương, Loại Bài Tập và Số Lượng Câu Hỏi</h2>
        <div className="flex space-x-4 mb-4">
          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="border p-2 rounded w-1/4"
          >
            <option value="">Chọn môn học</option>
            {subjects.map((subject) => (
              <option key={subject._id} value={subject._id}>
                {subject.name}
              </option>
            ))}
          </select>
          <select
            value={selectedChapterId}
            onChange={(e) => setSelectedChapterId(e.target.value)}
            className="border p-2 rounded w-1/4"
            disabled={!selectedSubjectId}
          >
            <option value="">Chọn chương</option>
            {chapters.map((chapter) => (
              <option key={chapter._id} value={chapter._id}>
                {chapter.name}
              </option>
            ))}
          </select>
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="border p-2 rounded w-1/4"
            disabled={!selectedSubjectId || !selectedChapterId}
          >
            <option value="">Chọn loại bài tập</option>
            <option value="multiple-choice">Trắc nghiệm</option>
            <option value="essay">Tự luận</option>
          </select>
          <input
            type="number"
            value={numQuestions}
            onChange={(e) => setNumQuestions(parseInt(e.target.value) || 5)}
            placeholder="Số câu hỏi (1-50)"
            className="border p-2 rounded w-1/4"
            min="1"
            max="50"
            disabled={!selectedSubjectId || !selectedChapterId}
          />
        </div>
        <div className="flex space-x-4">
          <button
            onClick={handleGenerateExercises}
            disabled={loading || !selectedSubjectId || !selectedChapterId || !selectedType || !numQuestions}
            className="bg-blue-500 text-white p-2 rounded hover:bg-blue-600 disabled:bg-gray-400"
          >
            {loading ? <FaSpinner className="spinner inline mr-2" /> : null}
            Tạo Bài Tập
          </button>
          <button
            onClick={handleChatAboutExercise}
            disabled={!selectedSubjectId || !selectedChapterId}
            className="bg-purple-500 text-white p-2 rounded hover:bg-purple-600 disabled:bg-gray-400"
          >
            Chat về Bài Tập
          </button>
        </div>
      </div>
      {/* Error Message */}
      {error && <div className="error-message text-red-500 mb-4">{error}</div>}
      {/* Navigation Links */}
      <div className="flex flex-col space-y-4">
        <Link
          to={`/exercises/multiple-choice${selectedSubjectId && selectedChapterId ? `?subjectId=${selectedSubjectId}&chapterId=${selectedChapterId}` : ''}`}
          className="bg-blue-500 text-white p-4 rounded hover:bg-blue-600"
        >
          Trắc Nghiệm
        </Link>
        <Link
          to={`/exercises/essay${selectedSubjectId && selectedChapterId ? `?subjectId=${selectedSubjectId}&chapterId=${selectedChapterId}` : ''}`}
          className="bg-green-500 text-white p-4 rounded hover:bg-green-600"
        >
          Tự Luận
        </Link>
      </div>
    </div>
  );
}