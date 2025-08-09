import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from '../../api/axiosClient';
import ProgressBar from '../../components/ProgressBar';
import { FaBook, FaClock, FaCalendarAlt, FaLightbulb, FaComments, FaSpinner, FaTrash, FaEdit } from 'react-icons/fa';
import '../../styles/PlanPage.css';

export default function PlanPage() {
  const [plansGrouped, setPlansGrouped] = useState([]);
  const [progressData, setProgressData] = useState({});
  const [loading, setLoading] = useState(false);
  const [allGoals, setAllGoals] = useState([]);
  const [subjects, setSubjects] = useState([]); // Lưu danh sách { name, id }
  const [goals, setGoals] = useState([]);
  const [newGoal, setNewGoal] = useState({ subjectId: '', subjectName: '', goalDescription: '', deadline: '', priority: 'medium', selectedChapters: [] });
  const [editIndex, setEditIndex] = useState(null);
  const [weekRange, setWeekRange] = useState('');
  const [weekOptions, setWeekOptions] = useState([]);
  const [generatedPlan, setGeneratedPlan] = useState([]);
  const [expandedGroups, setExpandedGroups] = useState({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [chaptersBySubject, setChaptersBySubject] = useState({});
  const navigate = useNavigate();

  const currentDate = new Date('2025-08-09');

  const fetchPlans = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/plan');
      console.log('[DEBUG] Fetch plans response:', res.data);
      const plans = res.data || [];
      if (plans.length > 0) {
        const newest = plans[0];
        setGeneratedPlan(newest.planDetails || []);
        const grouped = {};
        plans.forEach(p => {
          const key = new Date(p.generatedAt).toLocaleString();
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(p);
        });
        const sorted = Object.entries(grouped).sort((a, b) => new Date(b[0]) - new Date(a[0]));
        setPlansGrouped(sorted);
      } else {
        setGeneratedPlan([]);
        setPlansGrouped([]);
      }
      await updateWeekOptions();
    } catch (err) {
      console.error('Lỗi fetch plans:', err);
      setError('Không tải được kế hoạch! ' + (err.response?.data?.error || 'Lỗi không xác định'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const fetchSubjects = async () => {
      try {
        const res = await axios.get('/subjects/list');
        const subjectList = res.data.map(subject => ({
          id: subject._id,
          name: subject.name
        }));
        setSubjects(subjectList || []);
      } catch (err) {
        console.error('Lỗi lấy danh sách môn học:', err);
        setError('Không lấy được danh sách môn học!');
      }
    };
    const fetchGoals = async () => {
      try {
        const res = await axios.get('/goals');
        setAllGoals(res.data || []);
        setGoals(res.data || []);
      } catch (err) {
        console.error('Lỗi lấy danh sách mục tiêu:', err);
        setError('Không lấy được danh sách mục tiêu!');
      }
    };
    fetchSubjects();
    fetchGoals();
    fetchPlans();
  }, []);

  const updateWeekOptions = async () => {
    try {
      const res = await axios.get('/schedules');
      const schedules = res.data || [];
      console.log('[DEBUG] Fetched schedules for week options:', schedules);

      const baseOptions = [];
      let maxWeeks = 1;

      const scheduleDates = schedules
        .map(sch => new Date(sch.date))
        .filter(d => !isNaN(d) && d >= currentDate);

      if (scheduleDates.length > 0) {
        const maxDate = new Date(Math.max(...scheduleDates));
        const weeksToMax = Math.ceil((maxDate - currentDate) / (1000 * 60 * 60 * 24 * 7)) + 1;
        maxWeeks = Math.max(1, weeksToMax);
      }

      for (let i = 0; i < maxWeeks; i++) {
        const start = new Date(currentDate);
        start.setDate(start.getDate() - start.getDay() + 1 + i * 7);
        const end = new Date(start);
        end.setDate(end.getDate() + 6);
        const startStr = start.toISOString().split('T')[0];
        const endStr = end.toISOString().split('T')[0];
        const label = `Tuần ${i + 1}: ${startStr} đến ${endStr}`;
        baseOptions.push({ value: `${startStr}|${endStr}`, label });
      }
      setWeekOptions(baseOptions);
    } catch (err) {
      console.error('Lỗi lấy schedules cho week options:', err);
      const baseOptions = [];
      for (let i = 0; i < 4; i++) {
        const start = new Date(currentDate);
        start.setDate(start.getDate() - start.getDay() + 1 + i * 7);
        const end = new Date(start);
        end.setDate(end.getDate() + 6);
        const startStr = start.toISOString().split('T')[0];
        const endStr = end.toISOString().split('T')[0];
        const label = `Tuần ${i + 1}: ${startStr} đến ${endStr}`;
        baseOptions.push({ value: `${startStr}|${endStr}`, label });
      }
      setWeekOptions(baseOptions);
    }
  };

  useEffect(() => {
    updateWeekOptions();
  }, [goals]);

  const fetchChaptersForSubject = async (subjectId) => {
    try {
      const res = await axios.get(`/subjects/${subjectId}`);
      setChaptersBySubject(prev => ({ ...prev, [subjectId]: res.data.chapters || [] }));
    } catch (err) {
      console.error(`Lỗi lấy chapters cho subject ${subjectId}:`, err);
      setChaptersBySubject(prev => ({ ...prev, [subjectId]: [] }));
    }
  };

  const handleNewGoalChange = (e) => {
    const { name, value } = e.target;
    setNewGoal(prev => {
      if (name === 'subjectId') {
        const selectedSubject = subjects.find(sub => sub.id === value);
        fetchChaptersForSubject(value);
        return { ...prev, subjectId: value, subjectName: selectedSubject ? selectedSubject.name : '' };
      }
      return { ...prev, [name]: value };
    });
  };

  const handleChapterChange = (chapterId) => {
    setNewGoal(prev => {
      const selectedChapters = prev.selectedChapters.includes(chapterId)
        ? prev.selectedChapters.filter(id => id !== chapterId)
        : [...prev.selectedChapters, chapterId];
      return { ...prev, selectedChapters };
    });
  };

  const handleAddGoal = async () => {
    if (!newGoal.subjectId || !newGoal.goalDescription || !newGoal.deadline) {
      setError('Vui lòng nhập đầy đủ thông tin mục tiêu!');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      if (editIndex !== null) {
        const updatedGoals = [...goals];
        updatedGoals[editIndex] = { ...newGoal, subject: newGoal.subjectName };
        setGoals(updatedGoals);
        setSuccess('Cập nhật mục tiêu thành công!');
      } else {
        const res = await axios.post('/goals', {
          subject: newGoal.subjectName,
          subjectId: newGoal.subjectId, // Thêm subjectId vào payload
          goalDescription: newGoal.goalDescription,
          deadline: newGoal.deadline,
          priority: newGoal.priority,
          selectedChapters: newGoal.selectedChapters
        });
        setGoals([...goals, { ...res.data, subjectId: newGoal.subjectId }]);
        setAllGoals([...allGoals, { ...res.data, subjectId: newGoal.subjectId }]);
        setSuccess('Thêm mục tiêu thành công!');
      }
      setNewGoal({ subjectId: '', subjectName: '', goalDescription: '', deadline: '', priority: 'medium', selectedChapters: [] });
      setEditIndex(null);
    } catch (err) {
      setError('Lỗi khi lưu mục tiêu: ' + (err.response?.data?.error || 'Lỗi không xác định'));
    } finally {
      setLoading(false);
    }
  };

  const handleEditGoal = (index) => {
    const goal = goals[index];
    setNewGoal({
      subjectId: goal.subjectId || '',
      subjectName: goal.subject,
      goalDescription: goal.goalDescription,
      deadline: goal.deadline,
      priority: goal.priority,
      selectedChapters: goal.selectedChapters || []
    });
    setEditIndex(index);
    if (goal.subjectId) {
      fetchChaptersForSubject(goal.subjectId);
    }
  };

  const handleRemoveGoal = (index) => {
    setGoals(goals.filter((_, i) => i !== index));
    if (editIndex === index) {
      setNewGoal({ subjectId: '', subjectName: '', goalDescription: '', deadline: '', priority: 'medium', selectedChapters: [] });
      setEditIndex(null);
    }
  };

  const handleGeneratePlan = async () => {
    setLoading(true);
    setGeneratedPlan([]);
    setError('');

    try {
      const body = { goals: goals.map(goal => ({ ...goal, subject: goal.subjectName || goal.subject })) };
      if (weekRange) {
        const [weekStart, weekEnd] = weekRange.split('|');
        if (goals.length > 0) {
          const maxGoalDeadline = Math.max(...goals.map(g => new Date(g.deadline).getTime()));
          const weekEndDate = new Date(weekEnd).getTime();
          if (maxGoalDeadline < weekEndDate) {
            setError('Kế hoạch muốn tạo không phù hợp, vì tuần được chọn sau deadline của mục tiêu!');
            setLoading(false);
            return;
          }
        }
        body.weekStart = weekStart;
        body.weekEnd = weekEnd;
      } else {
        const res = await axios.get('/schedules');
        const schedules = res.data || [];
        const scheduleDates = schedules
          .map(sch => new Date(sch.date))
          .filter(d => !isNaN(d) && d >= currentDate);
        if (scheduleDates.length > 0) {
          const minDate = new Date(currentDate);
          minDate.setDate(minDate.getDate() - minDate.getDay() + 1);
          const maxDate = new Date(Math.max(...scheduleDates));
          body.weekStart = minDate.toISOString().split('T')[0];
          body.weekEnd = maxDate.toISOString().split('T')[0];
        } else {
          setError('Không có lịch học để tạo kế hoạch!');
          setLoading(false);
          return;
        }
      }
      console.log('[DEBUG] Sending plan request:', body);
      const res = await axios.post('/plan/generate', body);
      setGeneratedPlan(res.data.plan || []);
      await fetchPlans();
    } catch (err) {
      console.error('Lỗi tạo kế hoạch:', err);
      setError('Tạo kế hoạch thất bại: ' + (err.response?.data?.error || 'Lỗi không xác định'));
    } finally {
      setLoading(false);
    }
  };

  const fetchProgressForSubject = async (subjectId) => {
    try {
      const res = await axios.get(`/progress/${subjectId}`);
      setProgressData((prev) => ({ ...prev, [subjectId]: res.data }));
    } catch (err) {
      console.error(`Lỗi lấy tiến độ cho môn ${subjectId}:`, err);
      setProgressData((prev) => ({ ...prev, [subjectId]: { completionPercentage: 0, knowledgeGaps: [] } }));
    }
  };

  const handleAnalyzeProgress = async (subjectId) => {
    try {
      const res = await axios.post('/progress/analyze', { subjectId });
      setProgressData((prev) => ({ ...prev, [subjectId]: res.data.progress }));
    } catch (err) {
      setError('Phân tích tiến độ thất bại: ' + (err.response?.data?.error || 'Lỗi không xác định'));
    }
  };

  const handleUpdateProgress = async (subjectId, percentage, gaps) => {
    try {
      const res = await axios.post(`/progress/${subjectId}`, { completionPercentage: percentage, knowledgeGaps: gaps });
      setProgressData((prev) => ({ ...prev, [subjectId]: res.data.progress }));
    } catch (err) {
      setError('Cập nhật tiến độ thất bại: ' + (err.response?.data?.error || 'Lỗi không xác định'));
    }
  };

  const handleStudyWithAI = (item) => {
    navigate('/chat', { state: { planContext: item } });
  };

  const toggleGroup = (timestamp) => {
    setExpandedGroups(prev => ({
      ...prev,
      [timestamp]: !prev[timestamp]
    }));
  };

  const groupPlanByWeek = (planItems) => {
    const groups = {};
    planItems.forEach(item => {
      if (!groups[item.week]) groups[item.week] = [];
      groups[item.week].push(item);
    });
    return Object.entries(groups).sort((a, b) => a[0] - b[0]).map(([week, items]) => {
      const days = items.map(i => new Date(i.day));
      const minDay = new Date(Math.min(...days));
      const maxDay = new Date(Math.max(...days));
      const monday = new Date(minDay);
      monday.setDate(minDay.getDate() - (minDay.getDay() === 0 ? 6 : minDay.getDay() - 1));
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      const range = `${monday.toISOString().split('T')[0]} đến ${sunday.toISOString().split('T')[0]}`;
      return [week, items, range];
    });
  };

  return (
    <div className="plan-container">
      <div className="plan-card">
        <h2 className="plan-title">🧠 Kế hoạch học tập</h2>
        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}
        <div className="plan-group">
          <h3 className="text-xl font-semibold mb-4">🎯 Thêm mục tiêu học tập</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Môn học</label>
              <select
                name="subjectId"
                value={newGoal.subjectId}
                onChange={handleNewGoalChange}
                className="w-full border border-gray-300 rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Chọn môn học</option>
                {subjects.map((subject, idx) => (
                  <option key={idx} value={subject.id}>{subject.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mô tả mục tiêu</label>
              <textarea
                name="goalDescription"
                value={newGoal.goalDescription}
                onChange={handleNewGoalChange}
                placeholder="Nhập mô tả mục tiêu..."
                className="w-full border border-gray-300 rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows="3"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hạn chót</label>
              <input
                type="date"
                name="deadline"
                value={newGoal.deadline}
                onChange={handleNewGoalChange}
                className="w-full border border-gray-300 rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ưu tiên</label>
              <select
                name="priority"
                value={newGoal.priority}
                onChange={handleNewGoalChange}
                className="w-full border border-gray-300 rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="high">Cao</option>
                <option value="medium">Trung bình</option>
                <option value="low">Thấp</option>
              </select>
            </div>
          </div>
          {newGoal.subjectId && chaptersBySubject[newGoal.subjectId]?.length > 0 && (
            <div className="form-group">
              <label className="block text-sm font-medium text-gray-700 mb-1">Chọn chương (tùy chọn)</label>
              <div className="chapter-checkboxes">
                {chaptersBySubject[newGoal.subjectId].map((chapter) => (
                  <label key={chapter._id} className="block mb-1">
                    <input
                      type="checkbox"
                      value={chapter._id}
                      checked={newGoal.selectedChapters.includes(chapter._id)}
                      onChange={() => handleChapterChange(chapter._id)}
                      className="mr-2"
                    />
                    {chapter.name}
                  </label>
                ))}
              </div>
            </div>
          )}
          <button
            onClick={handleAddGoal}
            disabled={loading}
            className="generate-plan-button"
          >
            {loading ? <FaSpinner className="spinner inline mr-2" /> : null}
            {editIndex !== null ? 'Cập nhật Mục Tiêu' : 'Thêm Mục Tiêu'}
          </button>
        </div>
        <div className="plan-group">
          <label className="block text-sm font-medium text-gray-700 mb-1">Chọn tuần cụ thể (tùy chọn)</label>
          <select
            value={weekRange}
            onChange={(e) => setWeekRange(e.target.value)}
            className="w-full md:w-1/3 border border-gray-300 rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Tất cả các tuần</option>
            {weekOptions.map((option, idx) => (
              <option key={idx} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        {goals.length > 0 && (
          <div className="plan-group">
            <h3 className="text-xl font-semibold mb-4">📋 Danh sách mục tiêu</h3>
            <ul className="goal-list">
              {goals.map((goal, index) => (
                <li key={index} className="goal-item">
                  <div>
                    <strong>{goal.subject}</strong>: {goal.goalDescription} (Hạn chót: {goal.deadline}, Ưu tiên: {goal.priority})
                    {goal.selectedChapters?.length > 0 && (
                      <div>
                        <strong>Chương:</strong> {chaptersBySubject[goal.subjectId]?.filter(ch => goal.selectedChapters.includes(ch._id)).map(ch => ch.name).join(', ')}
                      </div>
                    )}
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleEditGoal(index)}
                      className="text-blue-500 hover:text-blue-700"
                    >
                      <FaEdit />
                    </button>
                    <button
                      onClick={() => handleRemoveGoal(index)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <FaTrash />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        <button
          onClick={handleGeneratePlan}
          disabled={loading}
          className="generate-plan-button"
        >
          {loading ? <FaSpinner className="spinner inline mr-2" /> : null}
          Tạo Kế Hoạch
        </button>
        {generatedPlan.length > 0 ? (
          <div className="plan-group">
            <h3 className="text-xl font-semibold mb-4">📅 Kế hoạch học tập mới nhất</h3>
            {groupPlanByWeek(generatedPlan).map(([week, items, range], wIdx) => (
              <div key={wIdx} className="plan-item">
                <h4 className="week-header">Tuần {week} ({range})</h4>
                <table className="plan-table">
                  <thead>
                    <tr>
                      <th>Ngày</th>
                      <th>Giờ</th>
                      <th>Môn học</th>
                      <th>Hoạt động</th>
                      <th>Lý do</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, index) => (
                      <tr key={index}>
                        <td>{item.day}</td>
                        <td>{item.time}</td>
                        <td>{item.subject}</td>
                        <td className="activity-cell" title={item.activity}>{item.activity}</td>
                        <td className="reason-cell" title={item.reason}>{item.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        ) : (
          <p className="no-plan-message">⚠️ Chưa có kế hoạch nào</p>
        )}
        <h3 className="text-xl font-semibold mt-8 mb-4">📚 Các đợt kế hoạch đã tạo</h3>
        {plansGrouped.length === 0 ? (
          <p className="no-plan-message">⚠️ Chưa có kế hoạch nào</p>
        ) : (
          plansGrouped.map(([generatedAt, items], idx) => (
            <div key={idx} className="plan-group">
              <div
                onClick={() => toggleGroup(generatedAt)}
                className="plan-group-header"
              >
                <span>📅 Đợt tạo: {generatedAt}</span>
                <span>{expandedGroups[generatedAt] ? '🔽' : '▶️'}</span>
              </div>
              {expandedGroups[generatedAt] && (
                <div className="plan-group-content">
                  {items.map((item, index) => {
                    const planItems = item.planDetails || [];
                    return (
                      <div key={index} className="plan-item">
                        {groupPlanByWeek(planItems).map(([week, planItems, range], wIdx) => (
                          <div key={wIdx} className="plan-item">
                            <h4 className="week-header">Tuần {week} ({range})</h4>
                            <table className="plan-table">
                              <thead>
                                <tr>
                                  <th>Ngày</th>
                                  <th>Giờ</th>
                                  <th>Môn học</th>
                                  <th>Hoạt động</th>
                                  <th>Lý do</th>
                                </tr>
                              </thead>
                              <tbody>
                                {planItems.map((planItem, pIdx) => (
                                  <tr key={pIdx}>
                                    <td>{planItem.day}</td>
                                    <td>{planItem.time}</td>
                                    <td>{planItem.subject}</td>
                                    <td className="activity-cell" title={planItem.activity}>{planItem.activity}</td>
                                    <td className="reason-cell" title={planItem.reason}>{planItem.reason}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}