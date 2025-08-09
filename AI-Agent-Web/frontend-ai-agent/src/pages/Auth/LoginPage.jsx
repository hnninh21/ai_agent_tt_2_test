import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from '../../api/axiosClient';
import { jwtDecode } from 'jwt-decode';
import { FaSpinner } from 'react-icons/fa';
import '../../styles/LoginPage.css';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      localStorage.removeItem('token');
      // Gọi API đăng nhập
      const res = await axios.post('/auth/login', { email, password });
      const token = res.data.token;
      console.log('Token received:', token);
      if (!token || token.split('.').length !== 3) {
        throw new Error('Token không hợp lệ từ server');
      }
      localStorage.setItem('token', token);

      // Ghi nhận đăng nhập
      try {
        await axios.post('/users/record-login');
        console.log('Đăng nhập đã được ghi nhận');
      } catch (recordErr) {
        console.error('Lỗi ghi nhận đăng nhập:', recordErr.response?.data?.error || recordErr.message);
        // Không ném lỗi để tránh làm gián đoạn luồng đăng nhập
      }

      // Kích hoạt sự kiện loginSuccess
      window.dispatchEvent(new Event('loginSuccess'));
      const decoded = jwtDecode(token);
      console.log('Decoded token:', decoded);
      // Chờ ngắn để đảm bảo sự kiện loginSuccess được xử lý
      setTimeout(() => {
        const redirectPath = decoded.role === 'admin' ? '/admin' : '/';
        navigate(redirectPath, { replace: true });
      }, 100);
    } catch (err) {
      setError(err.response?.data?.error || 'Đăng nhập thất bại');
      console.error('Login error:', err);
      localStorage.removeItem('token');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    localStorage.removeItem('token');
    window.dispatchEvent(new Event('logout'));
  }, []);

  return (
    <div className="login-container">
      <div className="login-card">
        <h2 className="login-title">Đăng Nhập</h2>
        {error && <div className="error-message">{error}</div>}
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
          <label className="form-label">Mật Khẩu</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu"
            className="form-input"
            required
          />
        </div>
        <button
          onClick={handleLogin}
          disabled={loading}
          className="login-button"
        >
          {loading ? <FaSpinner className="spinner" /> : null}
          Đăng Nhập
        </button>
        <p className="login-footer">
          Chưa có tài khoản? <Link to="/register" className="link">Đăng ký ngay</Link>
        </p>
        <p className="login-footer">
          <Link to="/forgot-password" className="link">Quên mật khẩu?</Link>
        </p>
        <div className="branding-footer">
          Powered by Trợ Lý Học Tập &copy; 2025
        </div>
      </div>
    </div>
  );
}