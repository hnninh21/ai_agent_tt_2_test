const mongoose = require('mongoose');

const UserProfileSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  name: String,
  age: Number,
  grade: String,
  email: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  totalAccessTime: { type: Number, default: 0 }, // Tổng thời gian truy cập (milliseconds)
  lastAccess: { type: Date }, // Lần truy cập cuối
  accessCount: { type: Number, default: 0 }, // Số lần đăng nhập
  accessLogs: [{ type: Date }], // Danh sách thời điểm đăng nhập
});

module.exports = mongoose.model('UserProfile', UserProfileSchema);