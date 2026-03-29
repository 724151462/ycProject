const express = require('express');
const router = express.Router();
const { body, query } = require('express-validator');
const seedanceController = require('../controllers/seedanceController');

// 创建视频生成任务
router.post(
  '/create',
  [
    body('text').optional().isString().withMessage('文本提示词必须是字符串'),
    body('referenceImages').optional().isArray().withMessage('参考图片必须是数组'),
    body('referenceVideos').optional().isArray().withMessage('参考视频必须是数组'),
    body('referenceAudios').optional().isArray().withMessage('参考音频必须是数组'),
    body('generateAudio').optional().isBoolean().withMessage('generateAudio 必须是布尔值'),
    body('ratio').optional().isString().withMessage('ratio 必须是字符串'),
    body('duration').optional().isInt({ min: 1 }).withMessage('duration 必须是正整数'),
    body('watermark').optional().isBoolean().withMessage('watermark 必须是布尔值'),
    body('tools').optional().isArray().withMessage('tools 必须是数组'),
    body('model').optional().isString().withMessage('model 必须是字符串'),
    body('scenario').optional().isString().withMessage('scenario 必须是字符串'),
  ],
  seedanceController.createVideo
);

// 查询视频生成任务结果
router.post(
  '/get_result',
  [
    body('id').notEmpty().withMessage('任务ID不能为空'),
  ],
  seedanceController.getVideoResult
);

// 获取历史记录列表
router.get(
  '/history',
  [
    query('page').optional().isInt({ min: 1 }).withMessage('页码必须是正整数'),
    query('pageSize').optional().isInt({ min: 1, max: 100 }).withMessage('每页数量必须在1-100之间'),
  ],
  seedanceController.getHistory
);

module.exports = router;
