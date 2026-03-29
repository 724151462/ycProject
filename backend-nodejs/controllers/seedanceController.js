const { validationResult } = require('express-validator');
const axios = require('axios');
const sharp = require('sharp');
const { createVideo, getVideoResult } = require('../utils/seedanceAPI');
const { addHistory, updateHistory, getHistory } = require('../utils/historyStorage');

/**
 * 校验参考图片URL是否符合规范
 * @param {Array} referenceImages - 参考图片数组
 * @returns {Promise<{valid: boolean, error?: string}>}
 */
async function validateReferenceImages(referenceImages) {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/bmp', 'image/tiff', 'image/gif'];
  const maxSize = 30 * 1024 * 1024; // 30MB
  const minDimension = 300;
  const maxDimension = 6000;
  const minAspectRatio = 0.4;
  const maxAspectRatio = 2.5;

  for (let i = 0; i < referenceImages.length; i++) {
    const img = referenceImages[i];
    if (!img || !img.url || !img.url.trim()) {
      continue;
    }

    try {
      // 下载图片
      const response = await axios.get(img.url, {
        responseType: 'arraybuffer',
        timeout: 10000,
        maxContentLength: 64 * 1024 * 1024 // 64MB
      });

      // 检查文件大小
      const buffer = Buffer.from(response.data);
      if (buffer.length > maxSize) {
        return {
          valid: false,
          error: `参考图片第 ${i + 1} 张大小超过 30MB`
        };
      }

      // 读取图片元数据
      const metadata = await sharp(buffer).metadata();
      const { width, height, format } = metadata;

      if (!width || !height) {
        return {
          valid: false,
          error: `无法读取参考图片第 ${i + 1} 张的尺寸信息`
        };
      }

      // 验证格式
      const mimeType = `image/${format}`;
      if (!allowedTypes.includes(mimeType)) {
        return {
          valid: false,
          error: `参考图片第 ${i + 1} 张格式不支持，仅支持 JPEG、PNG、WEBP、BMP、TIFF、GIF`
        };
      }

      // 验证尺寸范围
      if (width < minDimension || width > maxDimension || height < minDimension || height > maxDimension) {
        return {
          valid: false,
          error: `参考图片第 ${i + 1} 张尺寸超出范围，宽高长度需在 300-6000px 之间（当前：${width}x${height}）`
        };
      }

      // 验证宽高比
      const aspectRatio = width / height;
      if (aspectRatio < minAspectRatio || aspectRatio > maxAspectRatio) {
        return {
          valid: false,
          error: `参考图片第 ${i + 1} 张宽高比超出范围，需在 0.4-2.5 之间（当前：${aspectRatio.toFixed(2)}）`
        };
      }

    } catch (error) {
      console.error(`校验参考图片第 ${i + 1} 张失败:`, error.message);
      return {
        valid: false,
        error: `无法读取参考图片第 ${i + 1} 张，请检查图片URL是否有效`
      };
    }
  }

  return { valid: true };
}

/**
 * 创建视频生成任务控制器
 */
async function createVideoHandler(req, res, next) {
  try {
    // DEBUG 模式：直接返回 500 并打印请求参数
    if (process.env.DEBUG === 'true' || req.query.debug === '1') {
      console.log('[DEBUG] 收到生成请求，参数如下:');
      console.log(JSON.stringify(req.body, null, 2));
      return res.status(500).json({
        success: false,
        error: 'DEBUG 模式：模拟生成失败',
        debug: true,
        receivedBody: req.body,
      });
    }

    // 验证请求参数
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array(),
      });
    }

    const {
      text = '',
      referenceImages = [],
      referenceVideos = [],
      referenceAudios = [],
      generateAudio,
      ratio,
      duration,
      watermark,
      tools,
      model,
      scenario,
    } = req.body;

    // 根据场景进行验证
    const imageCount = referenceImages.filter(img => img && img.url && img.url.trim()).length;
    const videoCount = referenceVideos.filter(v => v && v.url && v.url.trim()).length;
    const audioCount = referenceAudios.filter(a => a && a.url && a.url.trim()).length;
    const hasImages = imageCount > 0;
    const hasVideos = videoCount > 0;
    const hasAudios = audioCount > 0;
    const hasText = text && text.trim().length > 0;

    // 多模态参考场景验证
    if (scenario === 'multimodal') {
      // 图片数量：0~9
      if (imageCount > 9) {
        return res.status(400).json({
          success: false,
          error: '多模态参考场景最多支持9张图片',
        });
      }
      // 视频数量：0~3
      if (videoCount > 3) {
        return res.status(400).json({
          success: false,
          error: '多模态参考场景最多支持3个参考视频',
        });
      }
      // 音频数量：0~3
      if (audioCount > 3) {
        return res.status(400).json({
          success: false,
          error: '多模态参考场景最多支持3个参考音频',
        });
      }
      // 不可单独输入音频，应至少包含 1 个参考视频或图片
      if (hasAudios && !hasImages && !hasVideos) {
        return res.status(400).json({
          success: false,
          error: '多模态参考场景不可单独输入音频，应至少包含 1 个参考视频或图片',
        });
      }
      // 至少要有一种参考媒体或文本提示词
      if (!hasImages && !hasVideos && !hasAudios && !hasText) {
        return res.status(400).json({
          success: false,
          error: '多模态参考场景至少需要一种参考媒体（图片、视频或音频）或文本提示词',
        });
      }
    }
    // 图生视频场景验证
    else if (scenario === 'text_to_video') {
      // 需要2张图片（首尾帧）
      if (imageCount !== 2) {
        return res.status(400).json({
          success: false,
          error: `图生视频场景需要2张图片（首帧和尾帧），当前有 ${imageCount} 张`,
        });
      }
      // 文本提示词可选
    }
    // 其他场景：文本提示词必填
    else if (!hasText) {
      return res.status(400).json({
        success: false,
        error: '文本提示词不能为空',
      });
    }

    // 校验参考图片是否符合规范
    if (referenceImages && referenceImages.length > 0) {
      const imageValidation = await validateReferenceImages(referenceImages);
      if (!imageValidation.valid) {
        return res.status(400).json({
          success: false,
          error: imageValidation.error,
        });
      }
    }

    const result = await createVideo({
      text: text || '',
      referenceImages,
      referenceVideos,
      referenceAudios,
      generateAudio,
      ratio,
      duration,
      watermark,
      tools,
      model,
    });

    console.log('[DEBUG] createVideo result:', JSON.stringify(result, null, 2));

    if (result.success) {
      // 保存历史记录
      const taskId = result.data?.id || result.data?.taskId;
      if (taskId) {
        const historyRecord = {
          taskId,
          text: text || '',
          referenceImages: referenceImages || [],
          referenceImages: referenceImages || [],
          referenceVideos: referenceVideos || [],
          referenceAudios: referenceAudios || [],
          generateAudio,
          ratio,
          duration,
          watermark,
          tools: tools || [],
          model,
          scenario, // 保存场景信息
          status: 'pending',
        };
        addHistory(historyRecord);
      }

      res.json({
        success: true,
        data: result.data,
      });
    } else {
      // 请求失败也保存历史记录
      const taskId = Date.now().toString();
      const historyRecord = {
        taskId,
        text: text || '',
        referenceImages: referenceImages || [],
        referenceVideos: referenceVideos || [],
        referenceAudios: referenceAudios || [],
        generateAudio,
        ratio,
        duration,
        watermark,
        tools: tools || [],
        model,
        scenario,
        status: 'failed',
        error: result.error || '请求失败',
      };
      addHistory(historyRecord);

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
 * 查询视频生成任务结果控制器
 */
async function getVideoResultHandler(req, res, next) {
  try {
    // 从 URL 参数获取 id
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        error: '任务ID不能为空',
      });
    }

    const result = await getVideoResult(id);

    if (result.success) {
      // 更新历史记录状态
      const data = result.data;
      const status = data?.status || data?.state;
      // 视频URL可能在 content.video_url 或直接 video_url
      const videoUrl = data?.content?.video_url || data?.video_url || data?.videoUrl || data?.url;
      
      if (status === 'completed' || status === 'success' || status === 'succeeded') {
        updateHistory(id, {
          status: 'completed',
          videoUrl: videoUrl || null,
        });
      } else if (status === 'failed' || status === 'error') {
        updateHistory(id, {
          status: 'failed',
        });
      } else {
        updateHistory(id, {
          status: 'processing',
        });
      }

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
 * 获取历史记录列表控制器
 */
async function getHistoryHandler(req, res, next) {
  try {
    // 验证请求参数
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array(),
      });
    }

    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 10;

    const historyData = getHistory(page, pageSize);

    res.json({
      success: true,
      data: historyData,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createVideo: createVideoHandler,
  getVideoResult: getVideoResultHandler,
  getHistory: getHistoryHandler,
};
