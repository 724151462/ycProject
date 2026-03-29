const { uploadToOSS, isValidImageType, isValidAudioType, isValidFileSize, validateImageDimensions } = require('../utils/ossUpload');
const sharp = require('sharp');

/**
 * 上传图片控制器
 */
async function uploadImageHandler(req, res, next) {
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
      location: 'uploadController.js:8',
      message: 'uploadImageHandler called',
      data: { hasFile: !!req.file, fileName: req.file?.originalname, fileSize: req.file?.size },
      timestamp: Date.now(),
      hypothesisId: 'A'
    }) + '\n';
    safeLogWrite(logEntry1);
    // #endregion agent log
    
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: '请选择要上传的图片文件',
      });
    }

    const { buffer, originalname, mimetype, size } = req.file;
    
    // #region agent log
    const logEntry2 = JSON.stringify({
      location: 'uploadController.js:18',
      message: 'file received and validated',
      data: { fileName: originalname, fileSize: size, mimeType: mimetype, bufferSize: buffer.length },
      timestamp: Date.now(),
      hypothesisId: 'A'
    }) + '\n';
    safeLogWrite(logEntry2);
    // #endregion agent log

    // 验证文件类型
    if (!isValidImageType(mimetype)) {
      return res.status(400).json({
        success: false,
        error: '不支持的图片格式，请上传 JPG、PNG、WebP、BMP、TIFF 或 GIF 格式',
      });
    }

    // 验证文件大小（30MB）
    if (!isValidFileSize(size)) {
      return res.status(400).json({
        success: false,
        error: '图片大小不能超过 30MB',
      });
    }

    // 验证图片尺寸
    try {
      const metadata = await sharp(buffer).metadata();
      const { width, height } = metadata;
      
      if (!width || !height) {
        return res.status(400).json({
          success: false,
          error: '无法读取图片尺寸信息',
        });
      }

      const dimensionValidation = validateImageDimensions(width, height);
      if (!dimensionValidation.valid) {
        return res.status(400).json({
          success: false,
          error: dimensionValidation.error,
        });
      }
    } catch (error) {
      console.error('读取图片尺寸失败:', error);
      return res.status(400).json({
        success: false,
        error: '无法读取图片尺寸，请确保图片格式正确',
      });
    }

    // 上传到 OSS
    // #region agent log
    const logEntry3 = JSON.stringify({
      location: 'uploadController.js:62',
      message: 'calling uploadToOSS',
      data: { fileName: originalname },
      timestamp: Date.now(),
      hypothesisId: 'A'
    }) + '\n';
    safeLogWrite(logEntry3);
    // #endregion agent log
    
    const result = await uploadToOSS(buffer, originalname, mimetype);

    // #region agent log
    const logEntry4 = JSON.stringify({
      location: 'uploadController.js:65',
      message: 'uploadToOSS result',
      data: { fileName: originalname, success: result.success, url: result.url, error: result.error },
      timestamp: Date.now(),
      hypothesisId: 'A'
    }) + '\n';
    safeLogWrite(logEntry4);
    // #endregion agent log

    if (result.success) {
      res.json({
        success: true,
        data: {
          url: result.url,
          fileName: result.fileName,
        },
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error || '图片上传失败',
      });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * 上传音频控制器
 */
async function uploadAudioHandler(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: '请选择要上传的音频文件',
      });
    }

    const { buffer, originalname, mimetype, size } = req.file;

    // 验证文件类型
    if (!isValidAudioType(mimetype, originalname)) {
      return res.status(400).json({
        success: false,
        error: '不支持的音频格式，请上传 MP3 格式',
      });
    }

    // 验证文件大小（30MB）
    if (!isValidFileSize(size)) {
      return res.status(400).json({
        success: false,
        error: '音频大小不能超过 30MB',
      });
    }

    // 上传到 OSS
    const result = await uploadToOSS(buffer, originalname, mimetype);

    if (result.success) {
      res.json({
        success: true,
        data: {
          url: result.url,
          fileName: result.fileName,
        },
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error || '音频上传失败',
      });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * 上传视频控制器
 */
async function uploadVideoHandler(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: '请选择要上传的视频文件',
      });
    }

    const { buffer, originalname, mimetype, size } = req.file;

    // 验证文件类型（支持 mp4 和 webm）
    const allowedVideoTypes = ['video/mp4', 'video/webm', 'video/quicktime'];
    const allowedExtensions = ['.mp4', '.webm', '.mov'];
    const hasValidType = allowedVideoTypes.includes(mimetype);
    const hasValidExt = allowedExtensions.some(ext => originalname.toLowerCase().endsWith(ext));

    if (!hasValidType && !hasValidExt) {
      return res.status(400).json({
        success: false,
        error: '不支持的视频格式，请上传 MP4、WebM 或 MOV 格式',
      });
    }

    // 验证文件大小（64MB）
    if (size > 64 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        error: '视频大小不能超过 64MB',
      });
    }

    // 上传到 OSS
    const result = await uploadToOSS(buffer, originalname, mimetype);

    if (result.success) {
      res.json({
        success: true,
        data: {
          url: result.url,
          fileName: result.fileName,
        },
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error || '视频上传失败',
      });
    }
  } catch (error) {
    next(error);
  }
}

module.exports = {
  uploadImage: uploadImageHandler,
  uploadAudio: uploadAudioHandler,
  uploadVideo: uploadVideoHandler,
};
