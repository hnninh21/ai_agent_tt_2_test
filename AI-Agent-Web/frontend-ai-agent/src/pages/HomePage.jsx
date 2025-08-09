import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FaUser, FaCalendar, FaChartLine, FaBook, FaPen, FaComment } from 'react-icons/fa';
import '../styles/HomePage.css';

export default function HomePage() {
  const [isLoggedIn, setIsLoggedIn] = useState(!!localStorage.getItem('token'));

  useEffect(() => {
    const checkLoginStatus = () => {
      setIsLoggedIn(!!localStorage.getItem('token'));
    };
    checkLoginStatus();
    window.addEventListener('storage', checkLoginStatus);
    window.addEventListener('loginSuccess', checkLoginStatus);
    return () => {
      window.removeEventListener('storage', checkLoginStatus);
      window.removeEventListener('loginSuccess', checkLoginStatus);
    };
  }, []);

  return (
    <div className="home-container">
      {/* Hero Section */}
      <section className="hero-section">
        <h1 className="hero-title">Chào Mừng Đến Với Trợ Lý Học Tập</h1>
        <p className="hero-description">
          Hỗ trợ học tập thông minh với công nghệ AI, giúp bạn quản lý môn học, theo dõi tiến độ và nhận hỗ trợ từ trợ lý AI!
        </p>
        {!isLoggedIn && (
          <div className="hero-buttons">
            <Link to="/register" className="btn btn-primary">Đăng Ký Ngay</Link>
            <Link to="/login" className="btn btn-secondary">Đăng Nhập</Link>
          </div>
        )}
      </section>

      {/* Features Section */}
      <section className="features-section">
        <h2 className="section-title">Các Tính Năng Chính</h2>
        <div className="features-grid">
          <div className="feature-card">
            <FaUser className="feature-icon" />
            <h3 className="feature-title">Hồ Sơ</h3>
            <p className="feature-description">Quản lý thông tin cá nhân và theo dõi lịch sử học tập của bạn.</p>
          </div>
          <div className="feature-card">
            <FaCalendar className="feature-icon" />
            <h3 className="feature-title">Thời Khóa Biểu</h3>
            <p className="feature-description">Lên kế hoạch học tập với lịch học chi tiết, dễ dàng quản lý thời gian.</p>
          </div>
          <div className="feature-card">
            <FaChartLine className="feature-icon" />
            <h3 className="feature-title">Tiến Độ</h3>
            <p className="feature-description">Theo dõi tiến độ học tập và nhận gợi ý cải thiện hiệu quả.</p>
          </div>
          <div className="feature-card">
            <FaBook className="feature-icon" />
            <h3 className="feature-title">Môn Học</h3>
            <p className="feature-description">Tùy chỉnh danh sách môn học và lộ trình học tập cá nhân hóa.</p>
          </div>
          <div className="feature-card">
            <FaPen className="feature-icon" />
            <h3 className="feature-title">Bài Tập</h3>
            <p className="feature-description">Làm bài tập trắc nghiệm và tự luận với hỗ trợ từ AI.</p>
          </div>
          <div className="feature-card">
            <FaComment className="feature-icon" />
            <h3 className="feature-title">Chat với AI</h3>
            <p className="feature-description">Nhận giải đáp thắc mắc và hỗ trợ học tập từ trợ lý AI thông minh.</p>
          </div>
        </div>
      </section>

      {/* Usage Section - Chỉ hiển thị khi chưa đăng nhập */}
      {!isLoggedIn && (
        <section className="usage-section">
          <h2 className="section-title">Trợ Lý Học Tập Dành Cho Ai?</h2>
          <div className="usage-grid">
            <div className="usage-card">
              <h3 className="usage-title">Học Sinh</h3>
              <p className="usage-description">
                Quản lý môn học, theo dõi tiến độ và nhận hỗ trợ từ AI để học hiệu quả hơn. Bắt đầu với các bài tập và lộ trình học tập cá nhân hóa.
              </p>
              <Link to="/register" className="btn btn-tertiary">Đăng Ký</Link>
            </div>
            <div className="usage-card">
              <h3 className="usage-title">Sinh Viên</h3>
              <p className="usage-description">
                Chủ động chuẩn bị kiến thức và bài tập - Tăng tính tự học đối với môi trường Đại học.
              </p>
              <Link to="/register" className="btn btn-tertiary">Đăng Ký</Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}