const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  userId: { type: String, required: true, unique: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  resetPasswordToken: { type: String }, // Token cho đặt lại mật khẩu
  resetPasswordExpires: { type: Date } // Thời gian hết hạn token
});

module.exports = mongoose.model('User', UserSchema);