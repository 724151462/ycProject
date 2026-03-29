const express = require('express');
const multer = require('multer');
const uploadController = require('../controllers/uploadController');
const { deleteFromOSS } = require('../utils/ossUpload');

const router = express.Router();

// 配置 multer：内存存储（直接上传到 OSS，不需要保存到本地）
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 64 * 1024 * 1024, // 64MB
  },
});

// 上传图片接口
router.post('/image', upload.single('file'), uploadController.uploadImage);

// 上传音频接口
router.post('/audio', upload.single('file'), uploadController.uploadAudio);

// 上传视频接口
router.post('/video', upload.single('file'), uploadController.uploadVideo);

// 删除文件接口
router.post('/delete', async (req, res) => {
  const { fileUrl } = req.body;

  if (!fileUrl) {
    return res.status(400).json({
      success: false,
      error: '请提供要删除的文件URL',
    });
  }

  try {
    const result = await deleteFromOSS(fileUrl);

    if (result.success) {
      res.json({
        success: true,
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error || '文件删除失败',
      });
    }
  } catch (error) {
    console.error('删除文件失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '文件删除失败',
    });
  }
});

module.exports = router;
