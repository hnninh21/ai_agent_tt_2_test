import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from '../../api/axiosClient';
import { FaSpinner } from 'react-icons/fa';
import '../../styles/ForgotPasswordPage.css';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showCodeInput, setShowCodeInput] = useState(false);
  const navigate = useNavigate();

  const handleSubmitEmail = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      await axios.post('/auth/forgot-password', { email });
      setSuccess('Mã xác nhận đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư.');
      setShowCodeInput(true);
    } catch (err) {
      setError('Lỗi: ' + (err.response?.data?.error || 'Không thể gửi mã xác nhận.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitCode = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      if (!/^\d{6}$/.test(resetCode)) {
        setError('Mã xác nhận phải là 6 chữ số.');
        setLoading(false);
        return;
      }
      await axios.post('/auth/verify-reset-code', { email, resetCode });
      navigate(`/reset-password/${resetCode}`); // Điều hướng với mã xác nhận
    } catch (err) {
      setError('Lỗi: ' + (err.response?.data?.error || 'Mã xác nhận không hợp lệ.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="forgot-password-container">
      <div className="forgot-password-card">
        <h2 className="forgot-password-title">Quên Mật Khẩu</h2>
        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}
        {!showCodeInput ? (
          <form onSubmit={handleSubmitEmail} className="forgot-password-form">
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
            <button
              type="submit"
              disabled={loading}
              className="forgot-password-button"
            >
              {loading ? <FaSpinner className="spinner" /> : null}
              Gửi Mã Xác Nhận
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmitCode} className="forgot-password-form">
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Nhập email của bạn"
                className="form-input"
                required
                disabled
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
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="forgot-password-button"
            >
              {loading ? <FaSpinner className="spinner" /> : null}
              Xác Nhận Mã
            </button>
          </form>
        )}
      </div>
    </div>
  );
}