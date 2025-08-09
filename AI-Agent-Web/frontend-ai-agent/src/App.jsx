import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { useState, useEffect } from 'react';
import Header from './pages/Header';
import LoginPage from './pages/Auth/LoginPage';
import RegisterPage from './pages/Auth/RegisterPage';
import ForgotPasswordPage from './pages/Auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/Auth/ResetPasswordPage';
import ProfilePage from './pages/Dashboard/ProfilePage';
import SchedulePage from './pages/Dashboard/SchedulePage';
import GoalsPage from './pages/Dashboard/GoalsPage';
import PlanPage from './pages/Dashboard/PlanPage';
import FeedbackPage from './pages/Dashboard/FeedbackPage';
import ChatPage from './pages/AI/ChatPage';
import SubjectsPage from './pages/SubjectsPage';
import ExercisesPage from './pages/ExercisesPage';
import MultipleChoicePage from './pages/MultipleChoicePage';
import EssayPage from './pages/EssayPage';
import AdminDashboard from './pages/AdminDashboard';
import ProgressPage from './pages/Dashboard/ProgressPage';
import HomePage from './pages/HomePage';
import './App.css';

export default function App() {
  const [isAdmin, setIsAdmin] = useState(() => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        if (token.split('.').length === 3) {
          const decoded = jwtDecode(token);
          return decoded.role === 'admin';
        }
        localStorage.removeItem('token');
        return false;
      } catch (error) {
        console.error('Invalid token in App.jsx:', error);
        localStorage.removeItem('token');
        return false;
      }
    }
    return false;
  });

  useEffect(() => {
    const updateAdminStatus = () => {
      const token = localStorage.getItem('token');
      if (token) {
        try {
          if (token.split('.').length === 3) {
            const decoded = jwtDecode(token);
            setIsAdmin(decoded.role === 'admin');
          } else {
            localStorage.removeItem('token');
            setIsAdmin(false);
          }
        } catch (error) {
          console.error('Invalid token in App.jsx:', error);
          localStorage.removeItem('token');
          setIsAdmin(false);
        }
      } else {
        setIsAdmin(false);
      }
    };
    window.addEventListener('loginSuccess', updateAdminStatus);
    window.addEventListener('logout', updateAdminStatus);
    return () => {
      window.removeEventListener('loginSuccess', updateAdminStatus);
      window.removeEventListener('logout', updateAdminStatus);
    };
  }, []);

  return (
    <BrowserRouter>
      <div className="app-container">
        <Header />
        <div className="app-content">
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
            <Route
              path="/dashboard/profile"
              element={isAdmin ? <Navigate to="/admin" replace /> : <ProfilePage />}
            />
            <Route
              path="/dashboard/schedule"
              element={isAdmin ? <Navigate to="/admin" replace /> : <SchedulePage />}
            />
            <Route
              path="/dashboard/goals"
              element={isAdmin ? <Navigate to="/admin" replace /> : <GoalsPage />}
            />
            <Route
              path="/dashboard/plan"
              element={isAdmin ? <Navigate to="/admin" replace /> : <PlanPage />}
            />
            <Route
              path="/dashboard/feedback"
              element={isAdmin ? <Navigate to="/admin" replace /> : <FeedbackPage />}
            />
            <Route
              path="/dashboard/progress"
              element={isAdmin ? <Navigate to="/admin" replace /> : <ProgressPage />}
            />
            <Route
              path="/chat"
              element={isAdmin ? <Navigate to="/admin" replace /> : <ChatPage />}
            />
            <Route
              path="/chat/:subjectId"
              element={isAdmin ? <Navigate to="/admin" replace /> : <ChatPage />}
            />
            <Route
              path="/subjects"
              element={isAdmin ? <Navigate to="/admin" replace /> : <SubjectsPage />}
            />
            <Route
              path="/exercises"
              element={isAdmin ? <Navigate to="/admin" replace /> : <ExercisesPage />}
            />
            <Route
              path="/exercises/multiple-choice"
              element={isAdmin ? <Navigate to="/admin" replace /> : <MultipleChoicePage />}
            />
            <Route
              path="/exercises/essay"
              element={isAdmin ? <Navigate to="/admin" replace /> : <EssayPage />}
            />
            <Route
              path="/admin"
              element={isAdmin ? <AdminDashboard /> : <Navigate to="/login" replace />}
            />
            <Route path="/" element={<HomePage />} />
            <Route path="/reset-password" element={<Navigate to="/forgot-password" replace />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}