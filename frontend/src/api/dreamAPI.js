import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

// 创建 axios 实例
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
});

// 请求拦截器：添加 token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 响应拦截器
api.interceptors.response.use(
  (response) => {
    return response.data;
  },
  (error) => {
    // 处理 401 未授权错误
    if (error.response?.status === 401) {
      localStorage.removeItem('authToken');
      window.location.href = '/login';
    }
    // 提取错误信息，如果是对象则提取 message
    let errorMsg = error.response?.data?.error;
    if (typeof errorMsg === 'object' && errorMsg !== null) {
      errorMsg = errorMsg.message || JSON.stringify(errorMsg);
    } else if (!errorMsg) {
      errorMsg = error.message || '请求失败';
    }
    return Promise.reject(new Error(errorMsg));
  }
);

/**
 * 创建视频生成任务
 * @param {object} params - 视频生成参数
 * @returns {Promise}
 */
export async function createVideo(params) {
  try {
    const response = await api.post('/dream/create', params);
    return response;
  } catch (error) {
    console.error('创建视频任务失败:', error);
    return {
      success: false,
      error: error.message || '创建视频任务失败'
    };
  }
}

/**
 * 获取视频生成结果
 * @param {string} id - 任务ID
 * @returns {Promise}
 */
export async function getVideoResult(id) {
  try {
    const response = await api.post(`/dream/result/${id}`, { id });
    return response;
  } catch (error) {
    console.error('获取视频结果失败:', error);
    // 处理 axios 错误，提取 error 对象中的 message
    let errorMsg = error.message || '获取视频结果失败';
    // 如果 message 是 "[object Object]" 或包含它，尝试解析原始响应
    if (errorMsg.includes('[object Object]') && error.response?.data?.error) {
      const rawError = error.response.data.error;
      errorMsg = typeof rawError === 'object' ? (rawError.message || JSON.stringify(rawError)) : rawError;
    }
    return {
      success: false,
      error: errorMsg
    };
  }
}

/**
 * 获取历史记录列表
 * @param {number} page - 页码
 * @param {number} pageSize - 每页数量
 * @returns {Promise}
 */
export async function getHistory(page = 1, pageSize = 10) {
  try {
    const response = await api.get('/dream/history', {
      params: { page, pageSize }
    });
    return response;
  } catch (error) {
    console.error('获取历史记录失败:', error);
    return {
      success: false,
      error: error.message || '获取历史记录失败',
      data: { list: [], hasMore: false }
    };
  }
}

/**
 * 再次生成视频
 * @param {string} taskId - 任务ID
 * @returns {Promise}
 */
export async function regenerateVideo(taskId) {
  try {
    const response = await api.post(`/dream/regenerate/${taskId}`);
    return response;
  } catch (error) {
    console.error('再次生成失败:', error);
    return {
      success: false,
      error: error.message || '再次生成失败'
    };
  }
}

/**
 * 删除历史记录
 * @param {string} taskId - 任务ID
 * @returns {Promise}
 */
export async function deleteHistory(taskId) {
  try {
    const response = await api.delete(`/dream/history/${taskId}`);
    return response;
  } catch (error) {
    console.error('删除历史记录失败:', error);
    return {
      success: false,
      error: error.message || '删除历史记录失败'
    };
  }
}

/**
 * 更新历史记录
 * @param {string} taskId - 任务ID
 * @param {object} updates - 更新内容 { status, videoUrl, error }
 * @returns {Promise}
 */
export async function updateHistory(taskId, updates) {
  try {
    const response = await api.put(`/dream/history/${taskId}`, updates);
    return response;
  } catch (error) {
    console.error('更新历史记录失败:', error);
    return {
      success: false,
      error: error.message || '更新历史记录失败'
    };
  }
}