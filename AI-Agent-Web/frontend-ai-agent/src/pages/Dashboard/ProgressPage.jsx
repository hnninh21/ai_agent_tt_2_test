import React, { useState, useEffect } from 'react';
import axios from '../../api/axiosClient';
import ProgressBar from '../../components/ProgressBar';
import { FaSpinner, FaCheck, FaTimes, FaSyncAlt } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom'; // Thêm import để redirect
import '../../styles/ProgressPage.css';

export default function ProgressPage() {
  const [subjects, setSubjects] = useState([]);
  const [progressData, setProgressData] = useState({});
  const [chapterData, setChapterData] = useState({}); // Lưu chapters per subject
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate(); // Thêm để redirect

  // Kiểm tra auth và redirect nếu không đăng nhập
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    fetchSubjects();
  }, [navigate]);

  // Fetch danh sách môn học
  const fetchSubjects = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/subjects/list');
      setSubjects(res.data);
      // Fetch tiến độ và chapters cho từng môn
      for (const sub of res.data) {
        await fetchProgressForSubject(sub._id);
        await fetchChaptersForSubject(sub._id);
      }
    } catch (err) {
      setError('Lấy danh sách môn học thất bại: ' + (err.response?.data?.error || 'Lỗi không xác định'));
    } finally {
      setLoading(false);
    }
  };

  // Fetch chapters cho một subject
  const fetchChaptersForSubject = async (subjectId) => {
    try {
      const res = await axios.get(`/subjects/${subjectId}`);
      setChapterData((prev) => ({ ...prev, [subjectId]: res.data.chapters || [] }));
    } catch (err) {
      console.error(`Lỗi lấy chapters cho subject ${subjectId}:`, err);
      setChapterData((prev) => ({ ...prev, [subjectId]: [] }));
    }
  };

  // Fetch tiến độ cho một môn cụ thể
  const fetchProgressForSubject = async (subjectId) => {
    try {
      const res = await axios.get(`/progress/${subjectId}`);
      setProgressData((prev) => ({ ...prev, [subjectId]: res.data }));
      console.log(`[DEBUG] Fetched progress for subject ${subjectId}:`, res.data);
    } catch (err) {
      if (err.response && err.response.status === 404) {
        setProgressData((prev) => ({ ...prev, [subjectId]: { completionPercentage: 0, knowledgeGaps: [] } }));
      } else {
        console.error(`Lỗi lấy tiến độ cho môn ${subjectId}:`, err);
        setProgressData((prev) => ({ ...prev, [subjectId]: { completionPercentage: 0, knowledgeGaps: [] } }));
      }
    }
  };

  // Phân tích và cập nhật gaps (call analyze)
  const handleUpdateGaps = async (subjectId) => {
    try {
      const res = await axios.post(`/progress/analyze/${subjectId}`);
      setProgressData((prev) => ({ ...prev, [subjectId]: res.data.progress }));
      console.log(`Cập nhật gaps thành công cho môn ${subjectId}`);
    } catch (err) {
      setError('Cập nhật gaps thất bại: ' + (err.response?.data?.error || 'Lỗi không xác định'));
    }
  };

  return (
    <div className="progress-container">
      <div className="progress-card">
        <h2 className="progress-title">Tiến Độ Học Tập</h2>
        {error && <div className="error-message">{error}</div>}

        {loading ? (
          <div className="loading">
            <FaSpinner className="spinner" />
          </div>
        ) : subjects.length === 0 ? (
          <p className="empty-message">Chưa có môn học nào.</p>
        ) : (
          subjects.map((sub) => {
            const prog = progressData[sub._id] || { completionPercentage: 0, knowledgeGaps: [] };
            const chapters = chapterData[sub._id] || [];
            const gapsMap = {};
            prog.knowledgeGaps.forEach((gapObj) => {
              gapsMap[gapObj.chapterId] = gapObj.gaps || [];
            });

            return (
              <div key={sub._id} className="subject-progress-section mb-8">
                <h3 className="text-xl font-bold mb-4">{sub.name}</h3>
                <p><strong>Tiến Độ Tổng:</strong> {prog.completionPercentage}%</p>
                <ProgressBar percentage={prog.completionPercentage} />
                <button
                  className="update-gaps-button mt-2"
                  onClick={() => handleUpdateGaps(sub._id)}
                >
                  <FaSyncAlt className="inline mr-1" /> Cập Nhật Gaps
                </button>
                <h4 className="text-lg font-semibold mt-4 mb-2">Danh Sách Chương</h4>
                <table className="progress-table w-full">
                  <thead>
                    <tr>
                      <th>Tên Chương</th>
                      <th>Trạng Thái</th>
                      <th>Lỗ Hổng Kiến Thức</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chapters.map((chapter) => {
                      const chapterGaps = gapsMap[chapter._id] || [];
                      const isCompleted = chapterGaps.length === 0; // Assume completed if no gaps, or based on progress logic
                      return (
                        <tr key={chapter._id}>
                          <td>{chapter.name}</td>
                          <td>
                            {isCompleted ? (
                              <FaCheck className="text-green-500" />
                            ) : (
                              <FaTimes className="text-red-500" />
                            )}
                            {isCompleted ? ' Hoàn Thành' : ' Đang Học'}
                          </td>
                          <td>
                            {chapterGaps.length > 0 ? (
                              <details className="accordion">
                                <summary>Xem Chi Tiết</summary>
                                <ul className="gaps-list">
                                  {chapterGaps.map((gap, idx) => (
                                    <li key={idx}>{gap}</li>
                                  ))}
                                </ul>
                              </details>
                            ) : (
                              'Không có lỗ hổng'
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}