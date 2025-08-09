const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ error: 'Không có token. Vui lòng đăng nhập.' });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ error: 'Định dạng token không hợp lệ.' });
  }

  const token = parts[1];
  if (!token || token.split('.').length !== 3) {
    return res.status(401).json({ error: 'Token không hợp lệ.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecret123');
    req.user = {
      userId: decoded.userId,
      role: decoded.role || 'user'
    };
    next();
  } catch (err) {
    console.error('❌ Token không hợp lệ:', err.message);
    return res.status(401).json({ error: 'Token không hợp lệ hoặc đã hết hạn.' });
  }
};