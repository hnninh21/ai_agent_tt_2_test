const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const cors = require('cors');

const app = express();
const port = process.env.PORT || 8000;

// Middleware ghi log cho tất cả request
app.use((req, res, next) => {
  console.log(`[API-GATEWAY] ${req.method} ${req.originalUrl} at ${new Date().toISOString()}`);
  console.log(`[API-GATEWAY] Headers:`, JSON.stringify(req.headers, null, 2));
  next();
});

// Cấu hình CORS
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Xác định các đường dẫn của user-agent-service
const userPaths = ['/users', '/goals', '/schedules', '/progress', '/chat'];

userPaths.forEach(path => {
  app.use(path, createProxyMiddleware({
    target: 'http://user-agent-service:6002',
    changeOrigin: true,
    pathRewrite: (path, req) => req.originalUrl,
    onProxyReq: (proxyReq, req, res) => {
      console.log(`[USER] → ${req.method} ${req.originalUrl} to http://user-agent-service:6002${req.url}`);
      if (req.headers.authorization) {
        proxyReq.setHeader('Authorization', req.headers.authorization);
      }
    },
    onError: (err, req, res) => {
      console.error(`[USER] ❌ Proxy error for ${req.originalUrl}:`, err.message);
      res.status(502).json({ error: `USER Proxy Error: ${err.message}` });
    }
  }));
});

// Proxy cho các dịch vụ khác
app.use('/auth', createProxyMiddleware({
  target: 'http://auth-agent-service:6001',
  changeOrigin: true,
  onProxyReq: (proxyReq, req, res) => {
    console.log(`[AUTH] → ${req.method} ${req.originalUrl} to http://auth-agent-service:6001${req.url}`);
    if (req.headers.authorization) {
      proxyReq.setHeader('Authorization', req.headers.authorization);
    }
  },
  onError: (err, req, res) => {
    console.error(`[AUTH] ❌ Proxy error for ${req.originalUrl}:`, err.message);
    res.status(502).json({ error: `AUTH Proxy Error: ${err.message}` });
  }
}));

app.use('/plan', createProxyMiddleware({
  target: 'http://plan-agent-service:6003',
  changeOrigin: true,
  onProxyReq: (proxyReq, req, res) => {
    console.log(`[PLAN] → ${req.method} ${req.originalUrl} to http://plan-agent-service:6003${req.url}`);
    if (req.headers.authorization) {
      proxyReq.setHeader('Authorization', req.headers.authorization);
    }
  },
  onError: (err, req, res) => {
    console.error(`[PLAN] ❌ Proxy error for ${req.originalUrl}:`, err.message);
    res.status(502).json({ error: `PLAN Proxy Error: ${err.message}` });
  }
}));

app.use('/ai', createProxyMiddleware({
  target: 'http://ai-agent-service:6004',
  changeOrigin: true,
  onProxyReq: (proxyReq, req, res) => {
    console.log(`[AI] → ${req.method} ${req.originalUrl} to http://ai-agent-service:6004${req.url}`);
    if (req.headers.authorization) {
      proxyReq.setHeader('Authorization', req.headers.authorization);
    }
  },
  onError: (err, req, res) => {
    console.error(`[AI] ❌ Proxy error for ${req.originalUrl}:`, err.message);
    res.status(502).json({ error: `AI Proxy Error: ${err.message}` });
  }
}));

app.use('/emotion', createProxyMiddleware({
  target: 'http://emotion-agent-service:6005',
  changeOrigin: true,
  onProxyReq: (proxyReq, req, res) => {
    console.log(`[EMOTION] → ${req.method} ${req.originalUrl} to http://emotion-agent-service:6005${req.url}`);
    if (req.headers.authorization) {
      proxyReq.setHeader('Authorization', req.headers.authorization);
    }
  },
  onError: (err, req, res) => {
    console.error(`[EMOTION] ❌ Proxy error for ${req.originalUrl}:`, err.message);
    res.status(502).json({ error: `EMOTION Proxy Error: ${err.message}` });
  }
}));

app.use('/subjects', createProxyMiddleware({
  target: 'http://subject-agent-service:6006',
  changeOrigin: true,
  pathRewrite: { '^/subjects': '' },
  onProxyReq: (proxyReq, req, res) => {
    console.log(`[SUBJECT] → ${req.method} ${req.originalUrl} to http://subject-agent-service:6006${req.url}`);
    if (req.headers.authorization) {
      proxyReq.setHeader('Authorization', req.headers.authorization);
    }
  },
  onError: (err, req, res) => {
    console.error(`[SUBJECT] ❌ Proxy error for ${req.originalUrl}:`, err.message);
    res.status(502).json({ error: `SUBJECT Proxy Error: ${err.message}` });
  }
}));

app.use('/exercises', createProxyMiddleware({
  target: 'http://exercise-agent-service:6007',
  changeOrigin: true,
  pathRewrite: { '^/exercises': '' },
  onProxyReq: (proxyReq, req, res) => {
    console.log(`[EXERCISE] → ${req.method} ${req.originalUrl} to http://exercise-agent-service:6007${req.url}`);
    if (req.headers.authorization) {
      proxyReq.setHeader('Authorization', req.headers.authorization);
    }
  },
  onError: (err, req, res) => {
    console.error(`[EXERCISE] ❌ Proxy error for ${req.originalUrl}:`, err.message);
    res.status(502).json({ error: `EXERCISE Proxy Error: ${err.message}` });
  }
}));

app.use('/admin', createProxyMiddleware({
  target: 'http://admin-agent-service:6008',
  changeOrigin: true,
  onProxyReq: (proxyReq, req, res) => {
    console.log(`[ADMIN] → ${req.method} ${req.originalUrl} to http://admin-agent-service:6008${req.url}`);
    if (req.headers.authorization) {
      proxyReq.setHeader('Authorization', req.headers.authorization);
    }
  },
  onError: (err, req, res) => {
    console.error(`[ADMIN] ❌ Proxy error for ${req.originalUrl}:`, err.message);
    res.status(502).json({ error: `ADMIN Proxy Error: ${err.message}` });
  }
}));

// Xử lý lỗi 404
app.use((req, res, next) => {
  console.log(`[API-GATEWAY] 404 Not Found: ${req.method} ${req.originalUrl}`);
  res.status(404).json({ error: 'Route not found' });
});

// Khởi động server
app.listen(port, () => {
  console.log(`🚀 API Gateway đang chạy tại http://localhost:${port}`);
});