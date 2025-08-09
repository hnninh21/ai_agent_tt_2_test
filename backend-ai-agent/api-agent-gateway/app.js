const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const cors = require('cors');
const path = require('path');

const app = express();
const port = process.env.PORT || 8000;

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Tùy chọn: Phục vụ tệp tĩnh nếu cần (ví dụ: từ thư mục 'static')
app.use('/static', express.static(path.join(__dirname, 'static')));

// Hàm trợ giúp để tạo proxy với ghi log và xử lý lỗi
const createProxy = (target, label, options = {}) => createProxyMiddleware({
  target,
  changeOrigin: true,
  selfHandleResponse: false,
  onProxyReq: (proxyReq, req) => {
    console.log(`[${label}] Proxying request: ${req.method} ${req.url}`);
  },
  onError: (err, req, res) => {
    console.error(`[${label}] Proxy error:`, err);
    res.status(500).send(`${label} Proxy Error`);
  },
  ...options
});

// Cấu hình proxy
// Dịch vụ xác thực (giả định tuyến đường tại '/', loại bỏ tiền tố)
app.use('/auth', createProxy('http://auth-agent-service:6001', 'AUTH'));  // Điều chỉnh cổng nếu khác

// Proxy cho dịch vụ user (không loại bỏ tiền tố cho từng nhóm tuyến đường)
app.use('/users', createProxy('http://user-agent-service:6002', 'USERS', {
  pathRewrite: { '^/users': '/users' }
}));
app.use('/goals', createProxy('http://user-agent-service:6002', 'GOALS', {
  pathRewrite: { '^/goals': '/goals' }
}));
app.use('/schedules', createProxy('http://user-agent-service:6002', 'SCHEDULES', {
  pathRewrite: { '^/schedules': '/schedules' }
}));
app.use('/progress', createProxy('http://user-agent-service:6002', 'PROGRESS', {
  pathRewrite: { '^/progress': '/progress' }
}));
app.use('/chat', createProxy('http://user-agent-service:6002', 'CHAT', {
  pathRewrite: { '^/chat': '/chat' }
}));

// Dịch vụ subject (tuyến đường tại '/', loại bỏ tiền tố - mặc định)
app.use('/subjects', createProxy('http://subject-agent-service:6006', 'SUBJECTS'));

// Dịch vụ plan (tuyến đường tại '/', loại bỏ tiền tố - mặc định)
app.use('/plans', createProxy('http://plan-agent-service:6003', 'PLANS'));  // Điều chỉnh cổng nếu khác

// Thêm proxy cho các dịch vụ khác (ví dụ: auth, feedback, exercises) tương tự nếu cần
// Ví dụ: app.use('/feedback', createProxy('http://feedback-service:6004', 'FEEDBACK'));
// Ví dụ: app.use('/exercises', createProxy('http://exercise-service:6005', 'EXERCISES'));

// Điểm cuối AI ask (nếu riêng biệt, ví dụ: cho tích hợp DeepSeek)
app.use('/ai', createProxy('http://ai-service:6007', 'AI'));  // Điều chỉnh nếu tồn tại

// Bắt tất cả cho lỗi 404
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Khởi động server
app.listen(port, () => {
  console.log(`🚀 API Gateway đang chạy tại http://localhost:${port}`);
});