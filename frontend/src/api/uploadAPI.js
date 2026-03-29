import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

// 创建专用的上传请求实例（不要设置 Content-Type，让 axios 自动处理）
const uploadApi = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // 上传超时 1 分钟
});

// 响应拦截器
uploadApi.interceptors.response.use(
  (response) => {
    return response.data;
  },
  (error) => {
    const message = error.response?.data?.error || error.message || '上传失败';
    return Promise.reject(new Error(message));
  }
);

/**
 * 验证图片尺寸
 * @param {File} file - 图片文件对象
 * @returns {Promise<object>} 验证结果 { valid: boolean, error?: string }
 */
async function validateImageDimensions(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      const width = img.width;
      const height = img.height;

      // 验证宽高长度范围 (300, 6000)
      if (width < 300 || width > 6000) {
        resolve({
          valid: false,
          error: `图片宽度必须在 300 到 6000 像素之间，当前宽度：${width}px`,
        });
        return;
      }

      if (height < 300 || height > 6000) {
        resolve({
          valid: false,
          error: `图片高度必须在 300 到 6000 像素之间，当前高度：${height}px`,
        });
        return;
      }

      // 验证宽高比 (0.4, 2.5)
      const aspectRatio = width / height;
      if (aspectRatio < 0.4 || aspectRatio > 2.5) {
        resolve({
          valid: false,
          error: `图片宽高比必须在 0.4 到 2.5 之间，当前宽高比：${aspectRatio.toFixed(2)}`,
        });
        return;
      }

      resolve({ valid: true });
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({
        valid: false,
        error: '无法读取图片尺寸，请确保图片格式正确',
      });
    };

    img.src = url;
  });
}

/**
 * 上传图片到后端（后端会代理上传到 OSS）
 * @param {File} file - 图片文件对象
 * @returns {Promise<object>} 返回图片 URL
 */
export async function uploadImage(file) {
  try {
    // 验证文件类型
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/bmp', 'image/tiff', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      throw new Error('不支持的图片格式，请上传 JPG、PNG、WebP、BMP、TIFF 或 GIF 格式');
    }

    // 验证文件大小（30MB）
    const maxSize = 30 * 1024 * 1024;
    if (file.size > maxSize) {
      throw new Error('图片大小不能超过 30MB');
    }

    // 验证图片尺寸
    const dimensionValidation = await validateImageDimensions(file);
    if (!dimensionValidation.valid) {
      throw new Error(dimensionValidation.error);
    }

    // 创建 FormData
    const formData = new FormData();
    formData.append('file', file);


    // 调用后端上传接口
    const response = await uploadApi.post('/upload/image', formData);


    if (response.success && response.data?.url) {
      return {
        success: true,
        url: response.data.url,
      };
    } else {
      throw new Error(response.error || '上传失败');
    }
  } catch (error) {
    console.error('图片上传失败:', error);
    return {
      success: false,
      error: error.message || '图片上传失败',
    };
  }
}

/**
 * 上传音频文件到后端（后端会代理上传到 OSS）
 * @param {File} file - 音频文件对象
 * @returns {Promise<object>} 返回音频 URL
 */
export async function uploadAudio(file) {
  try {
    // 验证文件类型（支持 mp3）
    const allowedTypes = ['audio/mpeg', 'audio/mp3', 'audio/mpeg3', 'audio/x-mpeg-3', 'audio/mp4', 'audio/wav', 'audio/ogg'];
    if (!allowedTypes.includes(file.type) && !file.name.toLowerCase().endsWith('.mp3')) {
      throw new Error('不支持的音频格式，请上传 MP3 格式');
    }

    // 验证文件大小（30MB）
    const maxSize = 30 * 1024 * 1024;
    if (file.size > maxSize) {
      throw new Error('音频大小不能超过 30MB');
    }

    // 创建 FormData
    const formData = new FormData();
    formData.append('file', file);

    // 调用后端上传接口
    const response = await uploadApi.post('/upload/audio', formData);

    if (response.success && response.data?.url) {
      return {
        success: true,
        url: response.data.url,
      };
    } else {
      throw new Error(response.error || '上传失败');
    }
  } catch (error) {
    console.error('音频上传失败:', error);
    return {
      success: false,
      error: error.message || '音频上传失败',
    };
  }
}

/**
 * 上传视频文件到后端（后端会代理上传到 OSS）
 * @param {File} file - 视频文件对象
 * @returns {Promise<object>} 返回视频 URL
 */
export async function uploadVideo(file) {
  try {
    // 验证文件类型（支持 mp4、webm、mov）
    const allowedTypes = ['video/mp4', 'video/webm', 'video/quicktime'];
    const allowedExtensions = ['.mp4', '.webm', '.mov'];
    if (!allowedTypes.includes(file.type) && !allowedExtensions.some(ext => file.name.toLowerCase().endsWith(ext))) {
      throw new Error('不支持的视频格式，请上传 MP4、WebM 或 MOV 格式');
    }

    // 验证文件大小（64MB）
    const maxSize = 64 * 1024 * 1024;
    if (file.size > maxSize) {
      throw new Error('视频大小不能超过 64MB');
    }

    // 创建 FormData
    const formData = new FormData();
    formData.append('file', file);

    // 调用后端上传接口
    const response = await uploadApi.post('/upload/video', formData);

    if (response.success && response.data?.url) {
      return {
        success: true,
        url: response.data.url,
      };
    } else {
      throw new Error(response.error || '上传失败');
    }
  } catch (error) {
    console.error('视频上传失败:', error);
    return {
      success: false,
      error: error.message || '视频上传失败',
    };
  }
}

/**
 * 通用文件上传函数（根据文件类型自动选择上传方式）
 * @param {File} file - 文件对象
 * @returns {Promise<object>} 返回文件 URL
 */
export async function uploadFile(file) {
  if (file.type.startsWith('image/')) {
    return await uploadImage(file);
  } else if (file.type.startsWith('audio/')) {
    return await uploadAudio(file);
  } else if (file.type.startsWith('video/')) {
    return await uploadVideo(file);
  } else {
    return {
      success: false,
      error: '不支持的文件类型',
    };
  }
}

/**
 * 从后端删除文件（会同步删除 OSS 上的文件）
 * @param {string} fileUrl - 文件的 URL
 * @returns {Promise<object>} 删除结果
 */
export async function deleteFile(fileUrl) {
  try {
    const response = await uploadApi.post('/upload/delete', { fileUrl });
    return response;
  } catch (error) {
    console.error('文件删除失败:', error);
    return {
      success: false,
      error: error.message || '文件删除失败',
    };
  }
}
