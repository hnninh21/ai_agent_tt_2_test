import React, { useState } from 'react';
import axios from '../../api/axiosClient';
import { useNavigate } from 'react-router-dom';
import { FaSpinner, FaGraduationCap } from 'react-icons/fa';
import '../../styles/RegisterPage.css';

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
    age: '',
    grade: ''
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const registerResponse = await axios.post('/auth/register', {
        email: formData.email,
        password: formData.password
      });
      const { token } = registerResponse.data;
      localStorage.setItem('token', token);
      await axios.put('/users/profile', {
        name: formData.name,
        age: parseInt(formData.age),
        grade: formData.grade
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSuccess('Đăng ký và tạo hồ sơ thành công!');
      window.dispatchEvent(new Event('loginSuccess')); // Dispatch custom event
      navigate('/dashboard/profile');
    } catch (err) {
      setError(err.response?.data?.error || 'Đăng ký thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-container">
      <div className="register-card">
        <h2 className="register-title">Đăng Ký</h2>
        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}
        <form onSubmit={handleRegister} className="register-form">
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="Nhập email"
                className="form-input"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Mật Khẩu</label>
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Nhập mật khẩu"
                className="form-input"
                required
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Họ Tên</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Nhập họ tên"
                className="form-input"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Tuổi</label>
              <input
                type="number"
                name="age"
                value={formData.age}
                onChange={handleChange}
                placeholder="Nhập tuổi"
                className="form-input"
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Lớp</label>
            <input
              type="text"
              name="grade"
              value={formData.grade}
              onChange={handleChange}
              placeholder="Nhập lớp học"
              className="form-input"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="register-button"
          >
            {loading ? <FaSpinner className="spinner" /> : null}
            Đăng Ký
          </button>
        </form>
        <p className="register-footer">
          Đã có tài khoản? <a href="/login" className="link">Đăng nhập</a>
        </p>
        <div className="branding-footer">
          Powered by AI Học Tập &copy; 2025
        </div>
      </div>
    </div>
  );
}