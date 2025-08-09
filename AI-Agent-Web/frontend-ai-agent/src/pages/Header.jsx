import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { FaGraduationCap, FaBars, FaTimes } from 'react-icons/fa';
import { jwtDecode } from 'jwt-decode';
import '../styles/Header.css';

export default function Header() {
  const [isLoggedIn, setIsLoggedIn] = useState(!!localStorage.getItem('token'));
  const [isAdmin, setIsAdmin] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const checkLoginStatus = () => {
    const token = localStorage.getItem('token');
    setIsLoggedIn(!!token);
    if (token) {
      try {
        if (token.split('.').length === 3) {
          const decoded = jwtDecode(token);
          setIsAdmin(decoded.role === 'admin');
        } else {
          console.error('Invalid token format');
          localStorage.removeItem('token');
          setIsAdmin(false);
          setIsLoggedIn(false);
          navigate('/login', { replace: true });
        }
      } catch (error) {
        console.error('Invalid token:', error);
        localStorage.removeItem('token');
        setIsAdmin(false);
        setIsLoggedIn(false);
        navigate('/login', { replace: true });
      }
    } else {
      setIsAdmin(false);
      setIsLoggedIn(false);
    }
  };

  useEffect(() => {
    checkLoginStatus();
    window.addEventListener('storage', checkLoginStatus);
    window.addEventListener('loginSuccess', checkLoginStatus);
    window.addEventListener('logout', checkLoginStatus);
    return () => {
      window.removeEventListener('storage', checkLoginStatus);
      window.removeEventListener('loginSuccess', checkLoginStatus);
      window.removeEventListener('logout', checkLoginStatus);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    setIsLoggedIn(false);
    setIsAdmin(false);
    setIsMenuOpen(false);
    navigate('/login', { replace: true });
    window.dispatchEvent(new Event('logout'));
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const handleLinkClick = () => {
    setIsMenuOpen(false);
  };

  const handleLogoClick = () => {
    if (isAdmin && location.pathname === '/admin') {
      return;
    }
    navigate('/', { replace: true });
    setIsMenuOpen(false);
  };

  return (
    <header className="header">
      <div className="header-content">
        <Link to={isAdmin ? '/admin' : '/'} className="logo-area" onClick={handleLogoClick}>
          <FaGraduationCap className="logo-icon" />
          <span className="logo-title">Trợ Lý Học Tập</span>
        </Link>
        <button
          className="menu-toggle"
          onClick={toggleMenu}
          aria-label={isMenuOpen ? 'Đóng menu' : 'Mở menu'}
        >
          {isMenuOpen ? <FaTimes /> : <FaBars />}
        </button>
        <nav className={`nav-links ${isMenuOpen ? 'open' : ''}`}>
          {isLoggedIn ? (
            isAdmin ? (
              <button onClick={handleLogout} className="nav-link logout-button">
                Đăng Xuất
              </button>
            ) : (
              <>
                <Link to="/" className="nav-link" onClick={handleLinkClick}>
                  Trang Chủ
                </Link>
                <Link to="/dashboard/profile" className="nav-link" onClick={handleLinkClick}>
                  Hồ Sơ
                </Link>
                <Link to="/dashboard/schedule" className="nav-link" onClick={handleLinkClick}>
                  Thời Khóa Biểu
                </Link>
                <Link to="/dashboard/progress" className="nav-link" onClick={handleLinkClick}>
                  Tiến Độ
                </Link>
                <Link to="/subjects" className="nav-link" onClick={handleLinkClick}>
                  Môn Học
                </Link>
                <Link to="/exercises" className="nav-link" onClick={handleLinkClick}>
                  Bài Tập
                </Link>
                <Link to="/chat" className="nav-link" onClick={handleLinkClick}>
                  Chat với AI
                </Link>
                <button onClick={handleLogout} className="nav-link logout-button">
                  Đăng Xuất
                </button>
              </>
            )
          ) : (
            <>
              <Link to="/login" className="nav-link" onClick={handleLinkClick}>
                Đăng Nhập
              </Link>
              <Link to="/register" className="nav-link" onClick={handleLinkClick}>
                Đăng Ký
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}