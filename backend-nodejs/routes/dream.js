const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const dreamController = require('../controllers/dreamController');
const seedanceController = require('../controllers/seedanceController');

// 生成图片
router.post(
  '/generate',
  [
    body('prompt').notEmpty().withMessage('提示词不能为空'),
    body('width').optional().isInt({ min: 256, max: 2048 }).withMessage('宽度必须在256-2048之间'),
    body('height').optional().isInt({ min: 256, max: 2048 }).withMessage('高度必须在256-2048之间'),
  ],
  dreamController.generateImage
);

// 创建视频生成任务
router.post('/create', seedanceController.createVideo);

// 查询任务状态
router.get('/task/:taskId', dreamController.getTaskStatus);

// 查询视频生成结果 (使用 seedance 的接口)
router.post('/result/:id', seedanceController.getVideoResult);

// 获取生成历史
router.get('/history', dreamController.getHistory);

// 添加历史记录
router.post('/history', dreamController.addHistory);

// 更新历史记录
router.put('/history/:taskId', dreamController.updateHistory);

module.exports = router;
