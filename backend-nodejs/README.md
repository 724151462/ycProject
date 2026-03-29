# 即梦接口对接后端服务

基于 Node.js + Express 的即梦接口对接后端服务。

## 技术栈

- Node.js
- Express
- Axios (HTTP 请求)
- Express Validator (参数验证)
- CORS (跨域处理)
- Dotenv (环境变量管理)

## 项目结构

```
backend-nodejs/
├── app.js                 # 应用入口文件
├── package.json          # 项目依赖配置
├── .env.example          # 环境变量示例
├── routes/               # 路由层
│   └── dream.js          # 即梦接口路由
├── controllers/          # 控制器层
│   └── dreamController.js # 即梦接口控制器
├── utils/                # 工具函数
│   └── dreamAPI.js       # 即梦接口封装
└── middleware/           # 中间件
    └── errorHandler.js   # 错误处理
```

## 安装与运行

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env` 并填入配置：

```bash
cp .env.example .env
```

编辑 `.env` 文件，填入即梦接口的 API Key 和 Base URL。

### 3. 启动服务

开发模式（自动重启）：
```bash
npm run dev
```

生产模式：
```bash
npm start
```

服务默认运行在 `http://localhost:3000`

## API 接口

### 1. 生成图片

**POST** `/api/dream/generate`

请求体：
```json
{
  "prompt": "一只可爱的小猫",
  "width": 1024,
  "height": 1024,
  "model": "default",
  "style": "default"
}
```

响应：
```json
{
  "success": true,
  "data": {
    "taskId": "xxx",
    "status": "processing"
  }
}
```

### 2. 查询任务状态

**GET** `/api/dream/task/:taskId`

响应：
```json
{
  "success": true,
  "data": {
    "taskId": "xxx",
    "status": "completed",
    "imageUrl": "https://..."
  }
}
```

### 3. 获取生成历史

**GET** `/api/dream/history?page=1&limit=20`

响应：
```json
{
  "success": true,
  "data": {
    "list": [...],
    "total": 100,
    "page": 1,
    "limit": 20
  }
}
```

## 注意事项

1. 请确保已配置正确的即梦接口 API Key
2. 根据实际即梦接口文档调整 `utils/dreamAPI.js` 中的接口调用逻辑
3. 生产环境请设置 `NODE_ENV=production`
