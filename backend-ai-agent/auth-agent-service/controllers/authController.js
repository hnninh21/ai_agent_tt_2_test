const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
const User = require('../models/User');

// Log biến môi trường để debug
console.log('EMAIL_HOST:', process.env.EMAIL_HOST || 'undefined');
console.log('EMAIL_PORT:', process.env.EMAIL_PORT || 'undefined');
console.log('EMAIL_USER:', process.env.EMAIL_USER || 'undefined');
console.log('EMAIL_PASS:', process.env.EMAIL_PASS ? '[HIDDEN]' : 'undefined');

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.EMAIL_PORT) || 587,
  secure: false, // true for port 465, false for 587
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  logger: true, // Bật log chi tiết
  debug: true // Bật debug để xem kết nối
});

exports.register = async (req, res) => {
  const { email, password } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ email, password: hashedPassword, userId: new mongoose.Types.ObjectId().toString() });
    const token = jwt.sign(
      { userId: user.userId, role: user.role || 'user' },
      process.env.JWT_SECRET || 'supersecret123',
      { expiresIn: '1d' }
    );
    res.status(201).json({ message: 'User registered', userId: user.userId, token });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign(
      { userId: user.userId || user._id.toString(), role: user.role || 'user' },
      process.env.JWT_SECRET || 'supersecret123',
      { expiresIn: '1d' }
    );
    res.json({ token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getUserInfo = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Không có token hoặc định dạng không hợp lệ.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecret123');

    const user = await User.findOne({ userId: decoded.userId });
    if (!user) {
      return res.status(404).json({ error: 'Không tìm thấy người dùng.' });
    }

    res.json({
      userId: user.userId,
      email: user.email,
      role: user.role || 'user'
    });
  } catch (err) {
    console.error('❌ Lỗi lấy thông tin người dùng:', err.message);
    res.status(401).json({ error: 'Token không hợp lệ hoặc đã hết hạn.' });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ error: 'Không tìm thấy email này.' });
    }

    // Tạo mã xác nhận ngẫu nhiên (6 chữ số)
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expires = new Date(Date.now() + 15 * 60 * 1000); // Hết hạn sau 15 phút

    await User.updateOne(
      { email },
      { resetPasswordToken: resetCode, resetPasswordExpires: expires }
    );

    // Gửi email chứa mã xác nhận
    const mailOptions = {
      from: `"Your App" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Mã Xác Nhận Đặt Lại Mật Khẩu',
      text: `Mã xác nhận của bạn là: ${resetCode}\nMã này có hiệu lực trong 15 phút.`,
      html: `<p>Mã xác nhận của bạn là: <b>${resetCode}</b></p><p>Mã này có hiệu lực trong 15 phút.</p>`
    };

    await transporter.sendMail(mailOptions);
    res.json({ message: 'Mã xác nhận đã được gửi đến email của bạn.' });
  } catch (err) {
    console.error('❌ Lỗi gửi mã xác nhận:', err.message);
    res.status(500).json({ error: 'Không thể gửi mã xác nhận.', detail: err.message });
  }
};

exports.verifyResetCode = async (req, res) => {
  try {
    const { email, resetCode } = req.body;
    const user = await User.findOne({
      email,
      resetPasswordToken: resetCode,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ error: 'Mã xác nhận không hợp lệ hoặc đã hết hạn.' });
    }

    res.json({ message: 'Mã xác nhận hợp lệ.' });
  } catch (err) {
    console.error('❌ Lỗi xác thực mã:', err.message);
    res.status(500).json({ error: 'Không thể xác thực mã.', detail: err.message });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { email, resetCode, newPassword } = req.body;
    const user = await User.findOne({
      email,
      resetPasswordToken: resetCode,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ error: 'Mã xác nhận không hợp lệ hoặc đã hết hạn.' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await User.updateOne(
      { email },
      { 
        password: hashedPassword,
        resetPasswordToken: null,
        resetPasswordExpires: null
      }
    );

    res.json({ message: 'Đặt lại mật khẩu thành công.' });
  } catch (err) {
    console.error('❌ Lỗi đặt lại mật khẩu:', err.message);
    res.status(500).json({ error: 'Không thể đặt lại mật khẩu.', detail: err.message });
  }
};