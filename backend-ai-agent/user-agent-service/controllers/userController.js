const UserProfile = require('../models/UserProfile');
const axios = require('axios');

const GATEWAY_URL = 'http://api-agent-gateway:8000';

exports.getProfile = async (req, res) => {
  try {
    // Lấy thông tin từ auth-agent-service
    const authResponse = await axios.get(`${GATEWAY_URL}/auth/me`, {
      headers: { Authorization: req.headers.authorization },
    });
    const { email } = authResponse.data;

    // Lấy hoặc tạo UserProfile
    let profile = await UserProfile.findOne({ userId: req.user.userId });
    if (!profile) {
      profile = await UserProfile.create({
        userId: req.user.userId,
        email,
        name: '',
        age: null,
        grade: '',
        role: req.user.role,
        totalAccessTime: 0,
        lastAccess: new Date(),
        accessCount: 0,
        accessLogs: [],
      });
    } else {
      // Đồng bộ email và cập nhật lastAccess
      profile = await UserProfile.findOneAndUpdate(
        { userId: req.user.userId },
        {
          email,
          lastAccess: new Date(),
        },
        { new: true }
      );
    }

    res.json(profile);
  } catch (err) {
    console.error('❌ Lỗi lấy hồ sơ:', err.message);
    res.status(500).json({ error: 'Không thể lấy hồ sơ', detail: err.message });
  }
};

exports.recordLogin = async (req, res) => {
  try {
    const { userId } = req.user;
    const profile = await UserProfile.findOneAndUpdate(
      { userId },
      {
        $inc: { accessCount: 1 },
        $push: { accessLogs: new Date() },
        lastAccess: new Date(),
      },
      { new: true, upsert: true }
    );
    res.json({ message: 'Ghi nhận đăng nhập thành công', profile });
  } catch (err) {
    console.error('❌ Lỗi ghi nhận đăng nhập:', err.message);
    res.status(500).json({ error: 'Không thể ghi nhận đăng nhập', detail: err.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, age, grade, email } = req.body;
    const updated = await UserProfile.findOneAndUpdate(
      { userId: req.user.userId },
      { name, age, grade, email },
      { new: true, upsert: true }
    );
    res.json(updated);
  } catch (err) {
    console.error('❌ Lỗi cập nhật hồ sơ:', err.message);
    res.status(500).json({ error: 'Không thể cập nhật hồ sơ', detail: err.message });
  }
};

exports.getAdminStats = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Chỉ admin mới có quyền truy cập thống kê.' });
    }

    const { filter } = req.query; // Bộ lọc: week, month, year
    let startDate;

    // Xác định khoảng thời gian dựa trên bộ lọc
    const now = new Date();
    if (filter === 'week') {
      startDate = new Date(now.setDate(now.getDate() - 7));
    } else if (filter === 'month') {
      startDate = new Date(now.setMonth(now.getMonth() - 1));
    } else if (filter === 'year') {
      startDate = new Date(now.setFullYear(now.getFullYear() - 1));
    }

    const profiles = await UserProfile.find({ role: { $ne: 'admin' } });
    const totalUsers = profiles.length;

    const ageDistribution = profiles.reduce((acc, profile) => {
      const age = profile.age || 'Không xác định';
      acc[age] = (acc[age] || 0) + 1;
      return acc;
    }, {});

    // Tính toán số lần đăng nhập và thời gian truy cập theo bộ lọc
    const topUsersByAccess = profiles
      .map((profile) => {
        let filteredAccessCount = profile.accessCount;
        let filteredAccessTime = profile.totalAccessTime;

        if (filter) {
          const filteredLogs = profile.accessLogs.filter(
            (log) => new Date(log) >= startDate
          );
          filteredAccessCount = filteredLogs.length;
          filteredAccessTime = filteredAccessCount * 60000; // Giả sử mỗi đăng nhập là 60s
        }

        return {
          name: profile.name,
          email: profile.email,
          totalAccessTime: filteredAccessTime,
          accessCount: filteredAccessCount,
        };
      })
      .filter((profile) => profile.totalAccessTime || profile.accessCount);

    // Top 5 theo thời gian truy cập
    const sortedByAccessTime = topUsersByAccess
      .sort((a, b) => b.totalAccessTime - a.totalAccessTime)
      .slice(0, 5);

    // Top 10 theo số lần đăng nhập
    const topUsersByAccessCount = topUsersByAccess
      .sort((a, b) => b.accessCount - a.accessCount)
      .slice(0, 10);

    res.json({
      totalUsers,
      ageDistribution,
      topUsersByAccess: sortedByAccessTime,
      topUsersByAccessCount,
    });
  } catch (err) {
    console.error('❌ Lỗi lấy thống kê admin:', err.message);
    res.status(500).json({ error: 'Không thể lấy thống kê admin', detail: err.message });
  }
};