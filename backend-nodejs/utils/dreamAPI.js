const axios = require('axios');

const DREAM_API_KEY = process.env.DREAM_API_KEY;
const DREAM_API_BASE_URL = process.env.DREAM_API_BASE_URL || 'https://api.dream.com/v1';

/**
 * 调用即梦接口
 * @param {string} endpoint - API 端点
 * @param {object} data - 请求数据
 * @param {string} method - HTTP 方法
 * @returns {Promise<object>} API 响应
 */
async function callDreamAPI(endpoint, data = {}, method = 'POST') {
  try {
    const url = `${DREAM_API_BASE_URL}${endpoint}`;
    const config = {
      method,
      url,
      headers: {
        'Authorization': `Bearer ${DREAM_API_KEY}`,
        'Content-Type': 'application/json',
      },
    };

    if (method === 'POST' || method === 'PUT') {
      config.data = data;
    } else {
      config.params = data;
    }

    const response = await axios(config);
    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    console.error('即梦接口调用失败:', error.message);
    return {
      success: false,
      error: error.response?.data || error.message,
      statusCode: error.response?.status || 500,
    };
  }
}

/**
 * 生成图片
 * @param {string} prompt - 提示词
 * @param {object} options - 可选参数
 * @returns {Promise<object>} 生成结果
 */
async function generateImage(prompt, options = {}) {
  const {
    width = 1024,
    height = 1024,
    model = 'default',
    style = 'default',
  } = options;

  return await callDreamAPI('/images/generate', {
    prompt,
    width,
    height,
    model,
    style,
  });
}

/**
 * 查询任务状态
 * @param {string} taskId - 任务ID
 * @returns {Promise<object>} 任务状态
 */
async function getTaskStatus(taskId) {
  return await callDreamAPI(`/tasks/${taskId}`, {}, 'GET');
}

/**
 * 获取生成历史
 * @param {object} params - 查询参数
 * @returns {Promise<object>} 历史记录
 */
async function getHistory(params = {}) {
  const { page = 1, limit = 20 } = params;
  return await callDreamAPI('/history', { page, limit }, 'GET');
}

module.exports = {
  callDreamAPI,
  generateImage,
  getTaskStatus,
  getHistory,
};
