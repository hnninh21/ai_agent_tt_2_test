import { useEffect, useState } from 'react';
import axios from '../../api/axiosClient';
import { FaSpinner } from 'react-icons/fa';
import '../../styles/ProfilePage.css';

export default function ProfilePage() {
  const [profile, setProfile] = useState({ name: '', age: '', grade: '', email: '' });
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  const fetchProfile = async () => {
    try {
      const [profileRes, goalsRes] = await Promise.all([
        axios.get('/users/profile'),
        axios.get('/goals')
      ]);
      setProfile({
        name: profileRes.data.name || '',
        age: profileRes.data.age || '',
        grade: profileRes.data.grade || '',
        email: profileRes.data.email || '',
        lastAccess: profileRes.data.lastAccess || ''
      });
      // Lọc các mục tiêu sắp đến hạn (trong 3 ngày tới)
      const currentDate = new Date();
      const threeDaysFromNow = new Date(currentDate);
      threeDaysFromNow.setDate(currentDate.getDate() + 3);
      const upcomingGoals = (goalsRes.data || []).filter(goal => {
        const deadline = new Date(goal.deadline);
        return deadline >= currentDate && deadline <= threeDaysFromNow;
      });
      setGoals(upcomingGoals);
      setLoading(false);
    } catch (err) {
      setError('Không lấy được dữ liệu hồ sơ hoặc mục tiêu: ' + (err.response?.data?.error || 'Lỗi không xác định'));
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleUpdate = async () => {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      await axios.put('/users/profile', {
        name: profile.name,
        age: parseInt(profile.age) || 0,
        grade: profile.grade,
        email: profile.email
      });
      setSuccess('Cập nhật hồ sơ thành công!');
      setIsEditing(false);
    } catch (err) {
      setError('Cập nhật thất bại: ' + (err.response?.data?.error || 'Lỗi không xác định'));
    } finally {
      setLoading(false);
    }
  };

  const toggleEdit = () => {
    setIsEditing(!isEditing);
    setError('');
    setSuccess('');
  };

  if (loading && !profile.name) {
    return (
      <div className="profile-loading">
        <FaSpinner className="spinner" />
      </div>
    );
  }

  return (
    <div className="profile-container">
      <div className="profile-card">
        <h2 className="profile-title">Hồ Sơ Cá Nhân</h2>
        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}
        <div className="profile-info">
          <div className="form-group">
            <label className="form-label">Họ Tên</label>
            {isEditing ? (
              <input
                type="text"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                placeholder="Nhập họ tên"
                className="form-input"
              />
            ) : (
              <p className="form-value">{profile.name || 'Chưa cập nhật'}</p>
            )}
          </div>
          <div className="form-group">
            <label className="form-label">Tuổi</label>
            {isEditing ? (
              <input
                type="number"
                value={profile.age}
                onChange={(e) => setProfile({ ...profile, age: e.target.value })}
                placeholder="Nhập tuổi"
                className="form-input"
              />
            ) : (
              <p className="form-value">{profile.age || 'Chưa cập nhật'}</p>
            )}
          </div>
          <div className="form-group">
            <label className="form-label">Lớp</label>
            {isEditing ? (
              <input
                type="text"
                value={profile.grade}
                onChange={(e) => setProfile({ ...profile, grade: e.target.value })}
                placeholder="Nhập lớp học"
                className="form-input"
              />
            ) : (
              <p className="form-value">{profile.grade || 'Chưa cập nhật'}</p>
            )}
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            {isEditing ? (
              <input
                type="email"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                placeholder="Nhập email"
                className="form-input"
              />
            ) : (
              <p className="form-value">{profile.email || 'Chưa cập nhật'}</p>
            )}
          </div>
          <div className="form-group">
            <label className="form-label">Lần Truy Cập Gần Nhất</label>
            <p className="form-value">
              {profile.lastAccess
                ? new Date(profile.lastAccess).toLocaleString('vi-VN', {
                    dateStyle: 'short',
                    timeStyle: 'short'
                  })
                : 'Chưa cập nhật'}
            </p>
          </div>
          <div className="form-group full-width">
            <label className="form-label">Mục Tiêu Sắp Đến Hạn (Trong 3 Ngày)</label>
            {goals.length > 0 ? (
              <ul className="goal-list">
                {goals.map((goal, index) => (
                  <li key={index} className={`goal-item ${goal.priority}`}>
                    <span>
                      <strong>{goal.subject}</strong>: {goal.goalDescription} (Hạn chót: {new Date(goal.deadline).toLocaleDateString('vi-VN')}, Ưu tiên: {goal.priority})
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="form-value">Không có mục tiêu sắp đến hạn</p>
            )}
          </div>
        </div>
        <div className="profile-actions">
          <button
            onClick={isEditing ? handleUpdate : toggleEdit}
            disabled={loading}
            className="profile-button"
          >
            {loading ? <FaSpinner className="spinner" /> : null}
            {isEditing ? 'Cập Nhật' : 'Chỉnh Sửa'}
          </button>
          {isEditing && (
            <button
              onClick={toggleEdit}
              disabled={loading}
              className="profile-button cancel-button"
            >
              Hủy
            </button>
          )}
        </div>
      </div>
    </div>
  );
}