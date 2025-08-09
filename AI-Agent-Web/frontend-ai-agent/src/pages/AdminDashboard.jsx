import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from '../api/axiosClient';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { FaSpinner } from 'react-icons/fa';
import '../styles/AdminDashboard.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    ageDistribution: {},
    topUsersByAccess: [],
    topUsersByAccessCount: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // Bộ lọc: all, week, month, year
  const navigate = useNavigate();

  const fetchStats = async () => {
    const token = localStorage.getItem('token');
    if (!token || token.split('.').length !== 3) {
      setError('Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.');
      localStorage.removeItem('token');
      navigate('/login', { replace: true });
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await axios.get('/users/admin/stats', {
        params: { filter: filter !== 'all' ? filter : undefined },
      });
      setStats(response.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Không thể tải dữ liệu thống kê');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    window.addEventListener('loginSuccess', fetchStats);
    return () => {
      window.removeEventListener('loginSuccess', fetchStats);
    };
  }, [filter]);

  const handleFilterChange = (e) => {
    setFilter(e.target.value);
  };

  const chartData = {
    labels: Object.keys(stats.ageDistribution),
    datasets: [
      {
        label: 'Số lượng người dùng theo độ tuổi',
        data: Object.values(stats.ageDistribution),
        backgroundColor: '#4CAF50',
        borderColor: '#388E3C',
        borderWidth: 1,
      },
    ],
  };

  const chartOptions = {
    scales: {
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: 'Số lượng người dùng',
        },
      },
      x: {
        title: {
          display: true,
          text: 'Độ tuổi',
        },
      },
    },
    plugins: {
      legend: {
        display: true,
        position: 'top',
      },
    },
  };

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold mb-4">Thống Kê Admin</h1>
      <div className="mb-4">
        <label className="mr-2">Lọc theo thời gian:</label>
        <select
          value={filter}
          onChange={handleFilterChange}
          className="border p-2 rounded"
        >
          <option value="all">Tất cả</option>
          <option value="week">Tuần</option>
          <option value="month">Tháng</option>
          <option value="year">Năm</option>
        </select>
      </div>
      {loading && <FaSpinner className="spinner" />}
      {error && <div className="text-red-500 mb-4">{error}</div>}

      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Tổng Số Người Dùng (Không tính Admin)</h2>
        <p className="text-gray-600 text-lg">{stats.totalUsers} người dùng</p>
      </div>

      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Độ Tuổi Sử Dụng Nhiều Nhất</h2>
        <div className="w-full max-w-md">
          <Bar data={chartData} options={chartOptions} />
        </div>
      </div>

      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Tài Khoản Truy Cập Nhiều Nhất (Thời Gian Sử Dụng)</h2>
        {stats.topUsersByAccess.length > 0 ? (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-100">
                <th className="p-2">Tên</th>
                <th className="p-2">Email</th>
                <th className="p-2">Thời Gian Sử Dụng (giờ)</th>
              </tr>
            </thead>
            <tbody>
              {stats.topUsersByAccess.map((user, index) => (
                <tr key={index} className="border-b">
                  <td className="p-2">{user.name}</td>
                  <td className="p-2">{user.email}</td>
                  <td className="p-2">{(user.totalAccessTime / 3600000).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-gray-600">Không có dữ liệu truy cập.</p>
        )}
      </div>

      <div>
        <h2 className="text-xl font-semibold mb-2">Tài Khoản Đăng Nhập Nhiều Nhất (Số Lần Đăng Nhập)</h2>
        {stats.topUsersByAccessCount.length > 0 ? (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-100">
                <th className="p-2">Tên</th>
                <th className="p-2">Email</th>
                <th className="p-2">Số Lần Đăng Nhập</th>
              </tr>
            </thead>
            <tbody>
              {stats.topUsersByAccessCount.map((user, index) => (
                <tr key={index} className="border-b">
                  <td className="p-2">{user.name}</td>
                  <td className="p-2">{user.email}</td>
                  <td className="p-2">{user.accessCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-gray-600">Không có dữ liệu đăng nhập.</p>
        )}
      </div>
    </div>
  );
}