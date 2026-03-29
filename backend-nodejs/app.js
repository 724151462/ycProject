const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const axios = require('axios');
require('dotenv').config();

const dreamRouter = require('./routes/dream');
const uploadRouter = require('./routes/upload');
const seedanceRouter = require('./routes/seedance');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;

// 预定义用户（生产环境应从数据库读取）
const users = [
  {
    id: 1,
    username: 'admin',
    password: crypto.createHash('sha256').update('yczsaigc').digest('hex'),
    role: 'admin'
  }
];

// JWT 密钥
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// 中间件
// CORS 配置
const corsOptions = {
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
  optionsSuccessStatus: 200,
};
app.use(cors(corsOptions));

// 日志配置（生产环境使用 combined 格式）
const logFormat = process.env.NODE_ENV === 'production' ? 'combined' : 'dev';
app.use(morgan(logFormat));

// bodyParser 必须在路由之前解析请求体
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// 登录接口
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ message: '用户名和密码不能为空' });
  }

  const passwordHash = crypto.createHash('sha256').update(password).digest('hex');
  const user = users.find(u => u.username === username && u.password === passwordHash);

  if (!user) {
    return res.status(401).json({ message: '用户名或密码错误' });
  }

  // 生成 JWT token
  const token = jwt.sign(
    { userId: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      role: user.role
    }
  });
});

// Token 验证接口
app.get('/api/validate', (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: '未授权' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    res.json({
      user: {
        id: decoded.userId,
        username: decoded.username,
        role: decoded.role
      }
    });
  } catch (error) {
    return res.status(401).json({ message: 'Token 无效或已过期' });
  }
});

// 登出接口
app.post('/api/logout', (req, res) => {
  res.json({ message: '登出成功' });
});

// 路由
app.get('/', (req, res) => {
  res.json({
    message: '即梦接口对接服务',
    version: '1.0.0',
    status: 'running'
  });
});

// OSS 资源代理（解决跨域问题）
app.get('/api/proxy/oss', async (req, res) => {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ error: '缺少 url 参数' });
  }

  try {
    const response = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 60000,
    });
    res.set('Content-Type', response.headers['content-type'] || 'application/octet-stream');
    res.send(response.data);
  } catch (error) {
    console.error('代理请求失败:', error.message);
    res.status(502).json({ error: '代理请求失败' });
  }
});

app.use('/api/dream', dreamRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/seedance', seedanceRouter);

// 错误处理中间件
app.use(errorHandler);

// 404 处理
app.use((req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});

module.exports = app;
