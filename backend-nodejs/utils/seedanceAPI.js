const axios = require('axios');

const ARK_API_KEY = process.env.ARK_API_KEY;
const SEEDANCE_API_BASE_URL = process.env.SEEDANCE_API_BASE_URL || 'http://118.196.64.1/api/v1/doubao';
// seedance-2.0-fast: ep-20260307130821-xw5wf
// seedance-2.0: ep-20260307130721-bx7tv
const DEFAULT_MODEL = 'ep-20260307130821-xw5wf';

/**
 * 调用 Seedance API
 * @param {string} endpoint - API 端点
 * @param {object} data - 请求数据
 * @param {string} method - HTTP 方法
 * @returns {Promise<object>} API 响应
 */
async function callSeedanceAPI(endpoint, data = {}, method = 'POST') {
  try {
    if (!ARK_API_KEY) {
      return {
        success: false,
        error: 'ARK_API_KEY 未配置',
      };
    }

    const url = `${SEEDANCE_API_BASE_URL}${endpoint}`;
    const config = {
      method,
      url,
      headers: {
        'Authorization': `Bearer ${ARK_API_KEY}`,
        'Content-Type': 'application/json',
      },
    };

    if (method === 'POST' || method === 'PUT') {
      config.data = data;
    } else {
      config.params = data;
    }

    const response = await axios(config);

    // 检查返回数据是否包含错误
    if (response.data && response.data.error) {
      return {
        success: false,
        data: response.data,
        error: response.data.error,
        statusCode: response.data.code || 400,
      };
    }

    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    console.error('Seedance 接口调用失败:', error.message);
    return {
      success: false,
      error: error.response?.data || error.message,
      statusCode: error.response?.status || 500,
    };
  }
}

/**
 * 创建视频生成任务
 * @param {object} params - 生成参数
 * @param {string} params.text - 文本提示词
 * @param {Array} params.referenceImages - 参考图片数组 [{url: string, role?: string}]
 * @param {Array} params.referenceVideos - 参考视频数组 [{url: string, role?: string}]
 * @param {Array} params.referenceAudios - 参考音频数组 [{url: string, role?: string}]
 * @param {boolean} params.generateAudio - 是否生成音频
 * @param {string} params.ratio - 视频比例，如 "16:9"
 * @param {number} params.duration - 视频时长（秒）
 * @param {boolean} params.watermark - 是否添加水印
 * @param {Array} params.tools - 工具数组，如 [{"type": "web_search"}]
 * @param {string} params.model - 模型名称，默认 doubao-seedance-2-0-260128
 * @returns {Promise<object>} 创建结果
 */
async function createVideo(params) {
  const {
    text,
    referenceImages = [],
    referenceVideos = [],
    referenceAudios = [],
    generateAudio = true,
    ratio = '16:9',
    duration = 8,
    // 默认关闭水印，除非前端显式传 true
    watermark = false,
    tools = [],
    model = DEFAULT_MODEL,
  } = params;

  // 构建 content 数组
  const content = [];
  
  // 只有当文本提示词不为空时才添加
  if (text && text.trim().length > 0) {
    content.push({
      type: 'text',
      text: text.trim(),
    });
  }

  // 添加参考图片
  if (referenceImages && referenceImages.length > 0) {
    referenceImages.forEach((img) => {
      if (img && img.url && img.url.trim()) {
        content.push({
          type: 'image_url',
          image_url: { url: img.url.trim() },
          role: img.role || 'reference_image',
        });
      }
    });
  }

  // 添加参考视频
  if (referenceVideos && referenceVideos.length > 0) {
    referenceVideos.forEach((video) => {
      if (video && video.url && video.url.trim()) {
        content.push({
          type: 'video_url',
          video_url: { url: video.url.trim() },
          role: video.role || 'reference_video',
        });
      }
    });
  }

  // 添加参考音频
  if (referenceAudios && referenceAudios.length > 0) {
    referenceAudios.forEach((audio) => {
      if (audio && audio.url && audio.url.trim()) {
        content.push({
          type: 'audio_url',
          audio_url: { url: audio.url.trim() },
          role: audio.role || 'reference_audio',
        });
      }
    });
  }

  // 确保 content 数组至少有一个元素
  if (content.length === 0) {
    throw new Error('content 数组不能为空，至少需要文本提示词或一种参考媒体');
  }

  const requestData = {
    model,
    content,
    generate_audio: generateAudio,
    ratio,
    duration,
    watermark,
  };

  // 如果有工具，添加工具参数
  if (tools.length > 0) {
    requestData.tools = tools;
  }

  return await callSeedanceAPI('/create', requestData, 'POST');
}

/**
 * 查询视频生成任务结果
 * @param {string} taskId - 任务ID
 * @returns {Promise<object>} 任务结果
 */
async function getVideoResult(taskId) {
  if (!taskId) {
    return {
      success: false,
      error: '任务ID不能为空',
    };
  }

  return await callSeedanceAPI('/get_result', { id: taskId }, 'POST');
}

module.exports = {
  callSeedanceAPI,
  createVideo,
  getVideoResult,
};
