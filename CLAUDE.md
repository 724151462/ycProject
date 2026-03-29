# YCProject Monorepo

## Project Structure

This is a monorepo containing frontend and backend applications:

- **frontend/**: Vue 3 + Vite frontend application
- **backend-nodejs/**: Express.js backend API

## Commands

### Frontend
```bash
cd frontend
npm install
npm run dev    # Start development server
npm run build  # Build for production
```

### Backend
```bash
cd backend-nodejs
npm install
npm run dev    # Start with nodemon
npm start      # Start production server
```


# ycProject Monorepo

## Project Structure
- `frontend/`: React/Vue 前端代码 (使用 npm/yarn)
- `backend-nodejs/`: Node.js API 后端代码 (使用 Express/NestJS)

## Development Commands
- Build all: `npm run build --prefix frontend && npm run build --prefix backend-nodejs`
- Test all: `npm test --prefix frontend && npm test --prefix backend-nodejs`

## gstack Instructions
- 当执行 /qa 时，请分别在两个目录下运行测试。
- 当执行 /ship 时，确保前后端协同通过。