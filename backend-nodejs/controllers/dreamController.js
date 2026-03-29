const { validationResult } = require('express-validator');
const { generateImage, getTaskStatus } = require('../utils/dreamAPI');
const { addHistory, updateHistory, getHistory: getLocalHistory, getHistoryByTaskId } = require('../utils/historyStorage');

/**
 * 生成图片控制器
 */
async function generateImageHandler(req, res, next) {
  try {
    // 验证请求参数
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array(),
      });
    }

    const { prompt, width, height, model, style } = req.body;

    const result = await generateImage(prompt, {
      width,
      height,
      model,
      style,
    });

    if (result.success) {
      res.json({
        success: true,
        data: result.data,
      });
    } else {
      res.status(result.statusCode || 500).json({
        success: false,
        error: result.error,
      });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * 查询任务状态控制器
 */
async function getTaskStatusHandler(req, res, next) {
  try {
    const { taskId } = req.params;

    if (!taskId) {
      return res.status(400).json({
        success: false,
        error: '任务ID不能为空',
      });
    }

    const result = await getTaskStatus(taskId);

    if (result.success) {
      res.json({
        success: true,
        data: result.data,
      });
    } else {
      res.status(result.statusCode || 500).json({
        success: false,
        error: result.error,
      });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * 获取生成历史控制器（本地存储）
 */
async function getHistoryHandler(req, res, next) {
  try {
    const { page = 1, limit = 20 } = req.query;

    const result = getLocalHistory(parseInt(page), parseInt(limit));

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * 添加历史记录控制器
 */
async function addHistoryHandler(req, res, next) {
  try {
    const record = req.body;
    const newRecord = addHistory(record);
    res.json({
      success: true,
      data: newRecord,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * 更新历史记录控制器
 */
async function updateHistoryHandler(req, res, next) {
  try {
    const { taskId } = req.params;
    const updates = req.body;
    const updated = updateHistory(taskId, updates);
    if (updated) {
      res.json({
        success: true,
        data: updated,
      });
    } else {
      res.status(404).json({
        success: false,
        error: '记录不存在',
      });
    }
  } catch (error) {
    next(error);
  }
}

module.exports = {
  generateImage: generateImageHandler,
  getTaskStatus: getTaskStatusHandler,
  getHistory: getHistoryHandler,
  addHistory: addHistoryHandler,
  updateHistory: updateHistoryHandler,
};
