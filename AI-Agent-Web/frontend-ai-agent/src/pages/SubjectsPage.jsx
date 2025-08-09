import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from '../api/axiosClient';
import SubjectForm from '../components/SubjectForm';
import ChapterForm from '../components/ChapterForm';
import ProgressBar from '../components/ProgressBar';
import { FaSpinner, FaPlus, FaBook } from 'react-icons/fa';
import '../styles/SubjectsPage.css';

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState([]);
  const [schedules, setSchedules] = useState({});
  const [progressData, setProgressData] = useState({});
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [showChapterForm, setShowChapterForm] = useState(false);
  const navigate = useNavigate();

  const fetchSubjects = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/subjects/list');
      setSubjects(res.data);
      console.log('[DEBUG] Fetched subjects:', res.data);
      for (const sub of res.data) {
        await fetchSchedulesForSubject(sub._id);
        await fetchProgressForSubject(sub._id);
      }
    } catch (err) {
      setError('Không thể tải danh sách môn học. Vui lòng thử lại sau.');
    } finally {
      setLoading(false);
    }
  };

  const fetchSchedulesForSubject = async (subjectId) => {
    try {
      const res = await axios.get(`/schedules?subjectId=${subjectId}`);
      setSchedules((prev) => ({ ...prev, [subjectId]: res.data }));
      console.log(`[DEBUG] Fetched schedules for subject ${subjectId}:`, res.data);
    } catch (err) {
      console.error(`Lỗi lấy schedules cho subject ${subjectId}:`, err);
      setSchedules((prev) => ({ ...prev, [subjectId]: [] }));
      setError('Không thể tải lịch học. Vui lòng thử lại sau.');
    }
  };

  const fetchProgressForSubject = async (subjectId) => {
    try {
      const res = await axios.get(`/progress/${subjectId}`);
      setProgressData((prev) => ({ ...prev, [subjectId]: res.data }));
      console.log(`[DEBUG] Fetched progress for subject ${subjectId}:`, res.data);
    } catch (err) {
      console.error(`Lỗi lấy tiến độ cho môn ${subjectId}:`, err);
      setProgressData((prev) => ({ ...prev, [subjectId]: { completionPercentage: 0, knowledgeGaps: [] } }));
      setError('Không thể tải tiến độ học. Vui lòng thử lại sau.');
    }
  };

  const handleUpdateProgress = async (subjectId, percentage, gaps) => {
    try {
      const res = await axios.post(`/progress/${subjectId}`, { completionPercentage: percentage, knowledgeGaps: gaps });
      setProgressData((prev) => ({ ...prev, [subjectId]: res.data.progress }));
      console.log(`Cập nhật tiến độ thành công cho môn ${subjectId}`);
    } catch (err) {
      setError('Không thể cập nhật tiến độ học. Vui lòng thử lại sau.');
    }
  };

  const handleGenerateRoadmap = async (subjectId) => {
    try {
      const res = await axios.post(`/subjects/${subjectId}/roadmap`);
      setSubjects((prev) =>
        prev.map((sub) =>
          sub._id === subjectId ? { ...sub, roadmap: res.data.roadmap } : sub
        )
      );
      console.log(`[DEBUG] Generated roadmap for subject ${subjectId}:`, res.data.roadmap);
    } catch (err) {
      setError('Không thể tạo lộ trình học. Vui lòng thử lại sau.');
    }
  };

  const handleStartChat = async (subjectId, subjectName) => {
    try {
      const res = await axios.get('/chat/histories');
      const formatted = res.data.map(hist => ({
        ...hist,
        subjectId: hist.subjectId || 'general',
        sessionId: hist.sessionId
      }));
      const recentSession = formatted
        .filter(hist => hist.subjectId === subjectId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
      const sessionId = recentSession ? recentSession.sessionId : null;
      navigate(`/chat/${subjectId}${sessionId ? `?sessionId=${sessionId}` : ''}`, {
        state: { planContext: { subjectId, subject: subjectName, goalDescription: `Học môn ${subjectName}` } }
      });
    } catch (err) {
      console.error('Lỗi khi lấy phiên chat:', err);
      setError('Không thể khởi động chat.');
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, []);

  const handleSubmitSuccess = () => {
    fetchSubjects();
    setShowSubjectForm(false);
    setShowChapterForm(false);
  };

  return (
    <div className="subjects-container">
      <div className="subjects-card">
        <h2 className="subjects-title">Quản Lý Môn Học</h2>
        {error && <div className="error-message">{error}</div>}

        <button
          onClick={() => setShowSubjectForm(!showSubjectForm)}
          className="toggle-button"
        >
          <FaPlus /> {showSubjectForm ? 'Ẩn Form Thêm Môn' : 'Thêm Môn Học Mới'}
        </button>
        {showSubjectForm && <SubjectForm onSubmitSuccess={handleSubmitSuccess} />}

        <div className="subjects-list">
          <h3 className="list-title">Danh Sách Môn Học</h3>
          {loading ? (
            <div className="loading">
              <FaSpinner className="spinner" />
            </div>
          ) : subjects.length === 0 ? (
            <p className="empty-message">Chưa có môn học nào.</p>
          ) : (
            <ul>
              {subjects.map((sub) => {
                const prog = progressData[sub._id] || { completionPercentage: 0, knowledgeGaps: [] };
                const chapterMap = sub.chapters?.reduce((map, chap) => {
                  map[chap._id] = chap.name;
                  return map;
                }, {}) || {};
                return (
                  <li key={sub._id} className="subject-item">
                    <details>
                      <summary className="subject-header">
                        <FaBook className="icon" />
                        <span>{sub.name}</span>
                      </summary>
                      <div className="subject-details">
                        <p><strong>Ngày Bắt Đầu:</strong> {sub.startDate ? new Date(sub.startDate).toLocaleDateString('vi-VN') : 'Chưa set'}</p>
                        <p><strong>Ngày Kết Thúc:</strong> {sub.endDate ? new Date(sub.endDate).toLocaleDateString('vi-VN') : 'Chưa set'}</p>
                        <p><strong>Tiến Độ:</strong></p>
                        <ProgressBar percentage={prog.completionPercentage} />
                        <p>{prog.completionPercentage}% hoàn thành</p>
                        <p><strong>Lỗ Hổng Kiến Thức:</strong></p>
                        {prog.knowledgeGaps.length > 0 ? (
                          <ul>
                            {prog.knowledgeGaps.map((gapObj, idx) => (
                              <li key={idx}>
                                <strong>Chương: {chapterMap[gapObj.chapterId] || 'Không xác định'}</strong>
                                <ul>
                                  {gapObj.gaps.length > 0 ? (
                                    gapObj.gaps.map((gap, gIdx) => (
                                      <li key={gIdx}>{gap}</li>
                                    ))
                                  ) : (
                                    <li>Không có lỗ hổng</li>
                                  )}
                                </ul>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          'Không có lỗ hổng'
                        )}
                        <button
                          className="update-progress-button"
                          onClick={() => {
                            const newPercent = prompt('Nhập phần trăm hoàn thành mới (0-100):', prog.completionPercentage);
                            const newGaps = prompt('Nhập lỗ hổng kiến thức mới (phân cách bằng dấu phẩy):', prog.knowledgeGaps.map(g => g.gaps).flat().join(', ')).split(',').map(g => g.trim());
                            if (newPercent !== null) {
                              handleUpdateProgress(sub._id, parseInt(newPercent) || 0, newGaps);
                            }
                          }}
                        >
                          Cập Nhật Tiến Độ
                        </button>
                        <p><strong>Lịch Học Chi Tiết:</strong></p>
                        {schedules[sub._id]?.length > 0 ? (
                          <ul className="schedule-sub-list">
                            {schedules[sub._id].map((sch, idx) => (
                              <li key={idx}>{new Date(sch.date).toLocaleDateString('vi-VN')} - {sch.timeSlot}</li>
                            ))}
                          </ul>
                        ) : (
                          <p>Chưa có lịch học.</p>
                        )}
                        <p><strong>Chương:</strong></p>
                        {sub.chapters?.length > 0 ? (
                          <ul className="chapter-list">
                            {sub.chapters.map((chap, idx) => (
                              <li key={idx}>
                                {chap.name}
                                <Link
                                  to={`/exercises?subjectId=${sub._id}&chapterId=${chap._id}`}
                                  className="chapter-exercise-link"
                                >
                                  Làm Bài Tập
                                </Link>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>Chưa có chương.</p>
                        )}
                        <p><strong>Lộ Trình Học:</strong></p>
                        {sub.roadmap?.length > 0 ? (
                          <ul className="roadmap-list">
                            {sub.roadmap.map((item, idx) => (
                              <li key={idx}>
                                <strong>{item.chapter}</strong> ({item.startDate} - {item.endDate})
                                <ul>
                                  {item.tasks.map((task, tIdx) => (
                                    <li key={tIdx}>{task}</li>
                                  ))}
                                </ul>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>
                            Chưa có lộ trình.{' '}
                            <button className="generate-roadmap-button" onClick={() => handleGenerateRoadmap(sub._id)}>
                              Tạo Lộ Trình
                            </button>
                          </p>
                        )}
                      </div>
                    </details>
                    <div className="subject-actions">
                      <button
                        onClick={() => {
                          setSelectedSubject(sub._id);
                          setShowChapterForm(!showChapterForm);
                        }}
                        className="add-chapter-button"
                      >
                        <FaPlus /> Thêm Chương
                      </button>
                      <button
                        onClick={() => handleStartChat(sub._id, sub.name)}
                        className="chat-subject-button"
                      >
                        Chat về {sub.name}
                      </button>
                    </div>
                    {showChapterForm && selectedSubject === sub._id && (
                      <ChapterForm subjectId={sub._id} onSubmitSuccess={handleSubmitSuccess} />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}