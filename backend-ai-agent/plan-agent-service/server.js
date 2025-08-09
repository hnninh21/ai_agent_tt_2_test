const express = require('express');
const mongoose = require('mongoose');
require('dotenv').config();
const planRoutes = require('./routes/plan');

const app = express();
app.use(express.json());

// Ghi log tất cả request
app.use((req, res, next) => {
  console.log(`[PLAN-SERVICE] ${req.method} ${req.originalUrl} at ${new Date().toISOString()}`);
  console.log(`[PLAN-SERVICE] Headers:`, JSON.stringify(req.headers, null, 2));
  next();
});

const MONGO_URI = process.env.MONGO_URI || 'mongodb://mongo:27017/plan-agent-db';
const PORT = process.env.PORT || 6003;

mongoose
  .connect(MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log('✅ Plan service DB connected'))
  .catch(err => {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1);
  });

// Gắn route trực tiếp tại /
app.use('/', planRoutes);

// Xử lý lỗi 404
app.use((req, res, next) => {
  console.log(`[PLAN-SERVICE] 404 Not Found: ${req.method} ${req.originalUrl}`);
  res.status(404).json({ error: 'Route not found' });
});

// Xử lý lỗi server
app.use((err, req, res, next) => {
  console.error(`[PLAN-SERVICE] Server error:`, err.message);
  res.status(500).json({ error: 'Internal server error', detail: err.message });
});

app.listen(PORT, () => {
  console.log(`🚀 Plan service running on port ${PORT}`);
  console.log(`🌐 Đang dùng URI Mongo: ${MONGO_URI}`);
});