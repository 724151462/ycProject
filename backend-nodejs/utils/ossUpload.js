const OSS = require('ali-oss');

let ossClient = null;

/**
 * 初始化 OSS 客户端
 */
function initOSSClient() {
  if (!ossClient) {
    // 在函数内部读取环境变量，确保 dotenv 已加载
    const OSS_ACCESS_KEY_ID = process.env.OSS_ACCESS_KEY_ID;
    const OSS_ACCESS_KEY_SECRET = process.env.OSS_ACCESS_KEY_SECRET;
    const OSS_BUCKET = process.env.OSS_BUCKET;
    const OSS_REGION = process.env.OSS_REGION || 'oss-cn-shenzhen';
    const OSS_ENDPOINT = process.env.OSS_ENDPOINT || `oss-${OSS_REGION}.aliyuncs.com`;

    // 检查环境变量并给出详细错误信息
    const missingVars = [];
    if (!OSS_ACCESS_KEY_ID) missingVars.push('OSS_ACCESS_KEY_ID');
    if (!OSS_ACCESS_KEY_SECRET) missingVars.push('OSS_ACCESS_KEY_SECRET');
    if (!OSS_BUCKET) missingVars.push('OSS_BUCKET');

    if (missingVars.length > 0) {
      throw new Error(
        `OSS 配置不完整，请检查环境变量。缺失的变量：${missingVars.join(', ')}。` +
        `请确保在 backend-nodejs/.env 文件中配置了这些变量。`
      );
    }

    // 阿里云 OSS 的配置方式
    ossClient = new OSS({
      accessKeyId: OSS_ACCESS_KEY_ID,
      accessKeySecret: OSS_ACCESS_KEY_SECRET,
      bucket: OSS_BUCKET,
      region: OSS_REGION,
      endpoint: OSS_ENDPOINT,
      timeout: 60000, // 上传超时 1 分钟
    });
  }
  return ossClient;
}

/**
 * 生成唯一的文件名
 * @param {string} originalName - 原始文件名
 * @returns {string} 新文件名
 */
function generateFileName(originalName) {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 15);
  const ext = originalName.split('.').pop();
  return `images/${timestamp}-${random}.${ext}`;
}

/**
 * 上传文件到 OSS
 * @param {Buffer} fileBuffer - 文件缓冲区
 * @param {string} originalName - 原始文件名
 * @param {string} mimeType - MIME 类型
 * @returns {Promise<object>} 上传结果，包含 URL
 */
async function uploadToOSS(fileBuffer, originalName, mimeType) {
  const fs = require('fs');
  const path = require('path');
  const logPath = path.join(__dirname, '../../.cursor/debug.log');
  
  // #region agent log
  // 安全写入日志：确保目录存在并使用 try-catch
  const safeLogWrite = (logEntry) => {
    try {
      const logDir = path.dirname(logPath);
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
      }
      fs.appendFileSync(logPath, logEntry);
    } catch (e) {
      // 忽略日志写入错误，不影响主流程
      console.warn('Failed to write debug log:', e.message);
    }
  };
  // #endregion agent log
  
  try {
    // #region agent log
    const logEntry1 = JSON.stringify({
      location: 'ossUpload.js:58',
      message: 'uploadToOSS started',
      data: { 
        fileName: originalName, 
        bufferSize: fileBuffer.length, 
        mimeType,
        hasAccessKeyId: !!process.env.OSS_ACCESS_KEY_ID,
        hasAccessKeySecret: !!process.env.OSS_ACCESS_KEY_SECRET,
        hasBucket: !!process.env.OSS_BUCKET,
        hasRegion: !!process.env.OSS_REGION
      },
      timestamp: Date.now(),
      hypothesisId: 'A'
    }) + '\n';
    safeLogWrite(logEntry1);
    // #endregion agent log
    
    const client = initOSSClient();
    const fileName = generateFileName(originalName);
    
    // #region agent log
    const logEntry2 = JSON.stringify({
      location: 'ossUpload.js:80',
      message: 'calling OSS put',
      data: { fileName: originalName, generatedFileName: fileName },
      timestamp: Date.now(),
      hypothesisId: 'A'
    }) + '\n';
    safeLogWrite(logEntry2);
    // #endregion agent log

    // 阿里云 OSS 上传
    const result = await client.put(fileName, fileBuffer, {
      mime: mimeType,
      headers: {
        'Cache-Control': 'max-age=31536000', // 1年缓存
      },
    });

    // 返回完整的访问 URL
    const url = result.url;

    // #region agent log
    const logEntry3 = JSON.stringify({
      location: 'ossUpload.js:100',
      message: 'OSS upload successful',
      data: { fileName: originalName, generatedFileName: fileName, url },
      timestamp: Date.now(),
      hypothesisId: 'A'
    }) + '\n';
    safeLogWrite(logEntry3);
    // #endregion agent log

    return {
      success: true,
      url,
      fileName,
    };
  } catch (error) {
    // #region agent log
    const logEntry4 = JSON.stringify({
      location: 'ossUpload.js:115',
      message: 'OSS upload failed',
      data: { 
        fileName: originalName, 
        error: error.message, 
        errorStack: error.stack,
        hasAccessKeyId: !!process.env.OSS_ACCESS_KEY_ID,
        hasAccessKeySecret: !!process.env.OSS_ACCESS_KEY_SECRET,
        hasBucket: !!process.env.OSS_BUCKET
      },
      timestamp: Date.now(),
      hypothesisId: 'A'
    }) + '\n';
    safeLogWrite(logEntry4);
    // #endregion agent log
    
    console.error('OSS 上传失败:', error);
    return {
      success: false,
      error: error.message || '文件上传失败',
    };
  }
}

/**
 * 验证文件类型
 * @param {string} mimeType - MIME 类型
 * @returns {boolean} 是否为允许的图片类型
 */
function isValidImageType(mimeType) {
  const allowedTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/bmp',
    'image/tiff',
    'image/gif',
  ];
  return allowedTypes.includes(mimeType);
}

/**
 * 验证音频文件类型
 * @param {string} mimeType - MIME 类型
 * @param {string} fileName - 文件名（用于扩展名检查）
 * @returns {boolean} 是否为允许的音频类型
 */
function isValidAudioType(mimeType, fileName = '') {
  const allowedTypes = [
    'audio/mpeg',
    'audio/mp3',
    'audio/mpeg3',
    'audio/x-mpeg-3',
    'audio/mp4',
    'audio/wav',
    'audio/ogg',
  ];
  // 检查 MIME 类型或文件扩展名
  return allowedTypes.includes(mimeType) || fileName.toLowerCase().endsWith('.mp3');
}

/**
 * 验证文件大小
 * @param {number} size - 文件大小（字节）
 * @param {number} maxSize - 最大大小（字节），默认 30MB
 * @returns {boolean} 是否在允许的大小范围内
 */
function isValidFileSize(size, maxSize = 30 * 1024 * 1024) {
  return size <= maxSize;
}

/**
 * 验证图片尺寸
 * @param {number} width - 图片宽度
 * @param {number} height - 图片高度
 * @returns {object} 验证结果 { valid: boolean, error?: string }
 */
function validateImageDimensions(width, height) {
  // 验证宽高长度范围 (300, 6000)
  if (width < 300 || width > 6000) {
    return {
      valid: false,
      error: `图片宽度必须在 300 到 6000 像素之间，当前宽度：${width}px`,
    };
  }

  if (height < 300 || height > 6000) {
    return {
      valid: false,
      error: `图片高度必须在 300 到 6000 像素之间，当前高度：${height}px`,
    };
  }

  // 验证宽高比 (0.4, 2.5)
  const aspectRatio = width / height;
  if (aspectRatio < 0.4 || aspectRatio > 2.5) {
    return {
      valid: false,
      error: `图片宽高比必须在 0.4 到 2.5 之间，当前宽高比：${aspectRatio.toFixed(2)}`,
    };
  }

  return { valid: true };
}

/**
 * 从 OSS 删除文件
 * @param {string} fileUrl - OSS 文件 URL
 * @returns {Promise<object>} 删除结果
 */
async function deleteFromOSS(fileUrl) {
  try {
    // 从完整 URL 中提取路径（去掉域名部分）
    const urlObj = new URL(fileUrl);
    const filePath = urlObj.pathname.substring(1); // 去掉开头的 /

    if (!filePath) {
      return { success: false, error: '无法解析文件路径' };
    }

    const client = initOSSClient();

    // 删除文件
    await client.delete(filePath);

    return { success: true };
  } catch (error) {
    console.error('OSS 文件删除失败:', error);
    return { success: false, error: error.message || 'OSS 文件删除失败' };
  }
}

module.exports = {
  uploadToOSS,
  deleteFromOSS,
  isValidImageType,
  isValidAudioType,
  isValidFileSize,
  validateImageDimensions,
};
