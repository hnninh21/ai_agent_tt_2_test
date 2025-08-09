import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from '../../api/axiosClient';
import { FaSpinner, FaPlus, FaChevronLeft, FaChevronRight, FaCalendarAlt, FaEdit, FaTrash } from 'react-icons/fa';
import '../../styles/SchedulePage.css';

export default function SchedulePage() {
  const [schedules, setSchedules] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [formData, setFormData] = useState({ date: '', timeSlot: '', subject: '' });
  const [editingSchedule, setEditingSchedule] = useState(null); // State để lưu lịch đang sửa
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [currentWeekStart, setCurrentWeekStart] = useState(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    return new Date(today.setDate(today.getDate() + diff));
  });
  const navigate = useNavigate();

  // Fetch danh sách lịch học
  const fetchSchedules = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/schedules');
      const uniqueSchedules = [...new Map(res.data.map(sch => [sch._id, {
        ...sch,
        date: new Date(sch.date)
      }])).values()];
      console.log('[DEBUG] Fetched schedules:', uniqueSchedules);
      setSchedules(uniqueSchedules);
    } catch (err) {
      setError('Lấy danh sách lịch học thất bại: ' + (err.response?.data?.error || 'Lỗi không xác định'));
    } finally {
      setLoading(false);
    }
  };

  // Fetch danh sách môn học
  const fetchSubjects = async () => {
    try {
      const scheduleSubjectsRes = await axios.get('/schedules/subjects');
      const subjectsListRes = await axios.get('/subjects/list');
      const combinedSubjects = [...new Set([...scheduleSubjectsRes.data, ...subjectsListRes.data.map(sub => sub.name)])];
      console.log('[DEBUG] Fetched subjects:', combinedSubjects);
      setSubjects(combinedSubjects);
    } catch (err) {
      console.error('Lỗi lấy môn học:', err);
      setError('Lấy danh sách môn học thất bại');
    }
  };

  useEffect(() => {
    fetchSchedules();
    fetchSubjects();
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.subject.trim()) {
      setError('Vui lòng nhập môn học');
      return;
    }
    if (!/^\d{2}:\d{2}\s*-\s*\d{2}:\d{2}$/.test(formData.timeSlot)) {
      setError('Khung giờ phải có định dạng HH:mm - HH:mm');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      if (editingSchedule) {
        // Cập nhật lịch
        await axios.put(`/schedules/${editingSchedule._id}`, formData);
        setSuccess('Cập nhật lịch học thành công!');
      } else {
        // Thêm lịch mới
        await axios.post('/schedules', formData);
        setSuccess('Thêm lịch học thành công!');
      }
      setFormData({ date: '', timeSlot: '', subject: '' });
      setEditingSchedule(null);
      fetchSchedules();
      fetchSubjects();
    } catch (err) {
      setError('Thao tác thất bại: ' + (err.response?.data?.error || 'Lỗi không xác định'));
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (schedule) => {
    setEditingSchedule(schedule);
    setFormData({
      date: schedule.date.toISOString().split('T')[0],
      timeSlot: schedule.timeSlot,
      subject: schedule.subject
    });
    setError('');
    setSuccess('');
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Bạn có chắc muốn xóa lịch học này?')) return;
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      await axios.delete(`/schedules/${id}`);
      setSuccess('Xóa lịch học thành công!');
      fetchSchedules();
      fetchSubjects();
    } catch (err) {
      setError('Xóa lịch học thất bại: ' + (err.response?.data?.error || 'Lỗi không xác định'));
    } finally {
      setLoading(false);
    }
  };

  const changeWeek = (direction) => {
    const newStart = new Date(currentWeekStart);
    newStart.setDate(newStart.getDate() + direction * 7);
    setCurrentWeekStart(newStart);
  };

  const getWeekDates = () => {
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(currentWeekStart);
      day.setDate(day.getDate() + i);
      dates.push(day.toISOString().split('T')[0]);
    }
    return dates;
  };

  const getSchedulesForWeek = () => {
    const weekDates = getWeekDates();
    return weekDates.map(date => ({
      date,
      items: schedules.filter(sch => sch.date.toISOString().split('T')[0] === date)
    }));
  };

  const handleViewPlan = () => {
    navigate('/dashboard/plan');
  };

  const weekSchedules = getSchedulesForWeek();
  const weekRange = `${currentWeekStart.toLocaleDateString('vi-VN', { month: 'short', day: 'numeric' })} - ${new Date(currentWeekStart.getTime() + 6 * 24 * 60 * 60 * 1000).toLocaleDateString('vi-VN', { month: 'short', day: 'numeric' })}`;

  return (
    <div className="schedule-container">
      <div className="schedule-card">
        <h2 className="schedule-title">Thời Khóa Biểu</h2>
        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}

        {/* Form thêm/sửa lịch */}
        <form onSubmit={handleSubmit} className="schedule-form">
          <div className="form-group">
            <label className="form-label">Ngày</label>
            <input
              type="date"
              name="date"
              value={formData.date}
              onChange={handleChange}
              className="form-input"
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Khung Giờ</label>
            <input
              type="text"
              name="timeSlot"
              value={formData.timeSlot}
              onChange={handleChange}
              placeholder="Ví dụ: 08:00 - 10:00"
              className="form-input"
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Môn Học</label>
            <input
              type="text"
              name="subject"
              value={formData.subject}
              onChange={handleChange}
              list="subjects-list"
              placeholder="Nhập tên môn học"
              className="form-input"
              required
            />
            <datalist id="subjects-list">
              {subjects.map((sub, idx) => (
                <option key={idx} value={sub} />
              ))}
            </datalist>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="schedule-button"
          >
            {loading ? <FaSpinner className="spinner" /> : editingSchedule ? <FaEdit /> : <FaPlus />}
            {editingSchedule ? 'Cập Nhật Lịch Học' : 'Thêm Lịch Học'}
          </button>
          {editingSchedule && (
            <button
              type="button"
              onClick={() => {
                setEditingSchedule(null);
                setFormData({ date: '', timeSlot: '', subject: '' });
                setError('');
                setSuccess('');
              }}
              className="cancel-button"
            >
              Hủy
            </button>
          )}
        </form>

        {/* Navigation tuần */}
        <div className="week-navigation">
          <button className="nav-button" onClick={() => changeWeek(-1)}>
            <FaChevronLeft /> Tuần trước
          </button>
          <span className="week-range">{weekRange}</span>
          <button className="nav-button" onClick={() => changeWeek(1)}>
            Tuần sau <FaChevronRight />
          </button>
        </div>

        {/* Bảng lịch học theo tuần */}
        <div className="schedule-table">
          <table>
            <thead>
              <tr>
                {getWeekDates().map(date => (
                  <th key={date}>{new Date(date).toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric' })}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {weekSchedules.map(({ date, items }) => (
                  <td key={date}>
                    {items.length === 0 ? (
                      <div className="no-schedule">Không có lịch</div>
                    ) : (
                      items.map(item => (
                        <div key={item._id} className="schedule-card">
                          <span>{item.timeSlot}</span>
                          <span className="subject-name">{item.subject}</span>
                          <div className="schedule-actions">
                            <button
                              onClick={() => handleEdit(item)}
                              className="action-button edit-button"
                            >
                              <FaEdit />
                            </button>
                            <button
                              onClick={() => handleDelete(item._id)}
                              className="action-button delete-button"
                            >
                              <FaTrash />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        <div className="plan-button-container">
          <button
            onClick={handleViewPlan}
            className="plan-button"
          >
            <FaCalendarAlt className="inline mr-2" />
            Kế hoạch học tập
          </button>
        </div>

        {loading && <div className="loading">Đang tải...</div>}
      </div>
    </div>
  );
}