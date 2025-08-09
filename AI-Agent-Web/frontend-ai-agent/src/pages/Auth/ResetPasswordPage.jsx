import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from '../../api/axiosClient';
import { FaSpinner } from 'react-icons/fa';
import '../../styles/ResetPasswordPage.css';

export default function ResetPasswordPage() {
  const { token } = useParams(); // Lấy mã xác nhận từ URL
  const [email, setEmail] = useState('');
  const [resetCode, setResetCode] = useState(token || '');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isCodeValid, setIsCodeValid] = useState(false);
  const navigate = useNavigate();

  const verifyCode = async () => {
    if (!email || !resetCode) {
      setError('Vui lòng nhập email và mã xác nhận.');
      setLoading(false);
      return;
    }
    try {
      await axios.post('/auth/verify-reset-code', { email, resetCode });
      setIsCodeValid(true);
      setLoading(false);
    } catch (err) {
      setError('Mã xác nhận không hợp lệ hoặc đã hết hạn. Vui lòng quay lại trang quên mật khẩu.');
      setLoading(false);
      setTimeout(() => navigate('/forgot-password'), 3000);
    }
  };

  useEffect(() => {
    if (token && email) {
      setLoading(true);
      verifyCode();
    }
  }, [email, token]);

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    await verifyCode();
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      if (newPassword.length < 8) {
        setError('Mật khẩu mới phải có ít nhất 8 ký tự.');
        setLoading(false);
        return;
      }
      await axios.post('/auth/reset-password', { email, resetCode, newPassword });
      setSuccess('Đặt lại mật khẩu thành công! Vui lòng đăng nhập với mật khẩu mới.');
      setTimeout(() => navigate('/login'), 3000);
    } catch (err) {
      setError('Lỗi: ' + (err.response?.data?.error || 'Không thể đặt lại mật khẩu.'));
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="reset-password-container">
        <div className="reset-password-card">
          <FaSpinner className="spinner" />
        </div>
      </div>
    );
  }

  return (
    <div className="reset-password-container">
      <div className="reset-password-card">
        <h2 className="reset-password-title">Đặt Lại Mật Khẩu</h2>
        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}
        {!isCodeValid ? (
          <form onSubmit={handleEmailSubmit} className="reset-password-form">
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Nhập email của bạn"
                className="form-input"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Mã Xác Nhận</label>
              <input
                type="text"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                placeholder="Nhập mã xác nhận"
                className="form-input"
                required
                disabled={!!token} // Vô hiệu hóa nếu mã từ URL
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="reset-password-button"
            >
              {loading ? <FaSpinner className="spinner" /> : null}
              Xác Minh Email và Mã
            </button>
          </form>
        ) : (
          <form onSubmit={handlePasswordSubmit} className="reset-password-form">
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                value={email}
                className="form-input"
                disabled
              />
            </div>
            <div className="form-group">
              <label className="form-label">Mã Xác Nhận</label>
              <input
                type="text"
                value={resetCode}
                className="form-input"
                disabled
              />
            </div>
            <div className="form-group">
              <label className="form-label">Mật Khẩu Mới</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nhập mật khẩu mới"
                className="form-input"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="reset-password-button"
            >
              {loading ? <FaSpinner className="spinner" /> : null}
              Đặt Lại Mật Khẩu
            </button>
          </form>
        )}
      </div>
    </div>
  );
}