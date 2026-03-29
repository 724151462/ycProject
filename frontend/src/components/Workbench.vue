<template>
  <div class="workbench-container">
    <!-- 预览弹窗 -->
    <div v-if="previewVisible" class="preview-modal" @click="closePreview">
      <div class="preview-content" @click.stop>
        <img v-if="previewType === 'image'" :src="previewUrl" class="preview-full-img" />
        <video v-else-if="previewType === 'video'" :src="previewUrl" controls class="preview-full-video"></video>
        <audio v-else-if="previewType === 'audio'" :src="previewUrl" controls class="preview-full-audio"></audio>
        <button class="preview-close-btn" @click="closePreview">&times;</button>
      </div>
    </div>

    <!-- 参考图上传规范提示 -->
    <div class="upload-tips">
      <el-icon><InfoFilled /></el-icon>
      <span>参考图上传规范：支持 JPEG、PNG、WEBP、BMP、TIFF、GIF；宽高比 0.4-2.5；宽高长度 300-6000px；单张图片小于 30MB，请求体大小不超过 64MB</span>
    </div>
    <div class="workbench-content">
      <!-- 上半部分：文件上传 + 提示词输入 -->
      <div class="top-section">
        <!-- 左侧：文件上传区域 -->
        <div class="upload-section">
          <div class="uploaded-files">
            <!-- 上传按钮 -->
            <div class="upload-area" @click="triggerFileUpload">
              <div class="upload-box">
                <el-icon class="upload-icon"><Plus /></el-icon>
                <span class="upload-text">参考内容</span>
              </div>
              <input
                ref="fileInputRef"
                type="file"
                multiple
                accept="image/*,video/*,audio/*"
                @change="handleFileSelect"
                class="hidden-input"
              />
            </div>

            <!-- 已上传的文件预览 -->
            <div
              v-for="file in store.referenceFiles"
              :key="file.id"
              class="file-preview"
              @click="previewFile(file)"
            >
              <img
                v-if="file.type === 'image'"
                :src="getThumbnailUrl(file)"
                alt=""
                class="preview-img"
              />
              <video v-else-if="file.type === 'video'" :src="getThumbnailUrl(file)" class="preview-video" @click.stop="handleVideoClick(file)"></video>
              <audio v-else-if="file.type === 'audio'" :src="getThumbnailUrl(file)" class="preview-audio" @click.stop="handleAudioClick(file)"></audio>
              <button @click.stop="handleRemoveFile(file.id)" class="remove-btn">×</button>
              <div v-if="file.uploading" class="uploading-overlay">
                <el-icon class="is-loading"><Loading /></el-icon>
              </div>
              <!-- 只在图片加载失败时显示错误，上传失败不影响预览显示 -->
              <div v-if="file.error && !file.preview" class="error-overlay" :title="file.error">
                <el-icon><Warning /></el-icon>
              </div>
              <!-- 上传失败但预览成功时，显示小图标提示 -->
              <div v-if="file.error && file.preview" class="upload-error-badge" :title="file.error">
                <el-icon><Warning /></el-icon>
              </div>
            </div>
          </div>
        </div>

        <!-- 右侧：提示词输入框 -->
        <div class="prompt-section">
          <el-input
            v-model="store.text"
            type="textarea"
             autosize
            :autosize="{ minRows: 12, maxRows: 20 }"
            placeholder="提示词"
            class="prompt-input"
          />
        </div>
      </div>

      <!-- 下半部分：工作台控制栏 -->
      <div class="workbench-bar">
        <!-- 视频生成下拉框 -->
        <el-dropdown trigger="click" class="control-item">
          <button class="control-btn">
            <el-icon class="control-icon"><VideoCamera /></el-icon>
            <span>视频生成</span>
            <el-icon class="arrow-down"><ArrowDown /></el-icon>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item>视频生成</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <!-- 模型选择 -->
        <el-dropdown trigger="click" class="control-item" @command="handleModelSelect">
          <button class="control-btn">
            <el-icon class="control-icon"><Box /></el-icon>
            <span>{{ selectedModelLabel }}</span>
            <el-icon class="arrow-down"><ArrowDown /></el-icon>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="seedance-2.0-fast">Seedance 2.0 Fast</el-dropdown-item>
              <el-dropdown-item command="seedance-2.0">Seedance 2.0</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <!-- 场景选择下拉框 -->
        <el-dropdown trigger="click" class="control-item" @command="handleSceneSelect">
          <button class="control-btn">
            <el-icon class="control-icon"><Setting /></el-icon>
            <span>{{ selectedSceneLabel }}</span>
            <el-icon class="arrow-down"><ArrowDown /></el-icon>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="multimodal">
                <el-icon v-if="store.scenario === SCENARIOS.MULTIMODAL" class="check-icon"><Check /></el-icon>
                多模态参考（图片 + 视频 + 音频）
              </el-dropdown-item>
              <el-dropdown-item command="edit">
                <el-icon v-if="store.scenario === SCENARIOS.EDIT" class="check-icon"><Check /></el-icon>
                编辑视频（图片 + 视频）
              </el-dropdown-item>
              <el-dropdown-item command="extend">
                <el-icon v-if="store.scenario === SCENARIOS.EXTEND" class="check-icon"><Check /></el-icon>
                延长视频（多个视频）
              </el-dropdown-item>
              <el-dropdown-item command="text_to_video">
                <el-icon v-if="store.scenario === SCENARIOS.TEXT_TO_VIDEO" class="check-icon"><Check /></el-icon>
                文本生视频
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <!-- 比例选择下拉框 -->
        <el-dropdown trigger="click" class="control-item" @command="handleRatioSelect">
          <button class="control-btn">
            <el-icon class="control-icon"><Iphone /></el-icon>
            <span>{{ store.ratio }}</span>
            <el-icon class="arrow-down"><ArrowDown /></el-icon>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="16:9">16:9</el-dropdown-item>
              <el-dropdown-item command="4:3">4:3</el-dropdown-item>
              <el-dropdown-item command="1:1">1:1</el-dropdown-item>
              <el-dropdown-item command="3:4">3:4</el-dropdown-item>
              <el-dropdown-item command="9:16">9:16</el-dropdown-item>
              <el-dropdown-item command="21:9">21:9</el-dropdown-item>
              <el-dropdown-item command="adaptive">adaptive</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <!-- 时长选择下拉框 -->
        <el-dropdown trigger="click" class="control-item" @command="handleDurationSelect">
          <button class="control-btn">
            <el-icon class="control-icon"><Clock /></el-icon>
            <span>{{ store.duration }}s</span>
            <el-icon class="arrow-down"><ArrowDown /></el-icon>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item 
                v-for="seconds in Array.from({length: 12}, (_, i) => i + 4)" 
                :key="seconds" 
                :command="seconds.toString()"
              >
                {{ seconds }}s
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

       

        <!-- 生成按钮 -->
        <button class="generate-btn" @click="handleGenerate">
          <el-icon><Top /></el-icon>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onBeforeUnmount, watch } from 'vue';
import {
  VideoCamera,
  ArrowDown,
  Box,
  Setting,
  Check,
  Iphone,
  Clock,
  Top,
  Star,
  Plus,
  Loading,
  Warning,
  InfoFilled,
} from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { useVideoStore, SCENARIOS } from '../stores/videoStore';

const store = useVideoStore();

// OSS URL 转换函数
const convertOssUrl = (url) => {
  if (!url) return url;
  // 如果已经是代理 URL，不再重复转换
  if (url.includes('/api/proxy/oss')) {
    return url;
  }
  // 如果是 OSS URL，转换为代理 URL
  if (url.includes('oss-cn-shenzhen')) {
    return `/api/proxy/oss?url=${encodeURIComponent(url)}`;
  }
  return url;
};

// 预览状态
const previewVisible = ref(false);
const previewUrl = ref('');
const previewType = ref('');

// 预览文件
const previewFile = (file) => {
  let url = file.preview || file.url;
  if (!url) return;

  // 预览时：如果 URL 是 OSS 原始 URL，转换为代理 URL（解决 CORS 问题）
  // 提交时 store 会用原始 URL
  if (url.includes('oss-cn-shenzhen') || url.includes('yc-tuchuang')) {
    url = `/api/proxy/oss?url=${encodeURIComponent(url)}`;
  }
  console.log('[Workbench] previewFile:', { url, type: file.type });

  previewUrl.value = url;
  // 兼容新的 type 格式（'image'）和旧的格式（'image/jpeg'）
  if (file.type === 'image' || file.type.startsWith('image/')) {
    previewType.value = 'image';
  } else if (file.type === 'video' || file.type.startsWith('video/')) {
    previewType.value = 'video';
  } else if (file.type === 'audio' || file.type.startsWith('audio/')) {
    previewType.value = 'audio';
  }
  previewVisible.value = true;
};

// 关闭预览
const closePreview = () => {
  previewVisible.value = false;
  previewUrl.value = '';
  previewType.value = '';
};

// 处理视频点击
const handleVideoClick = (file) => {
  previewFile(file);
};

// 处理音频点击
const handleAudioClick = (file) => {
  previewFile(file);
};

// 监听 store.error 变化，显示错误提示
watch(
  () => store.error,
  (newError) => {
    if (newError) {
      ElMessage.error(newError);
    }
  }
);

// 文件上传相关
const fileInputRef = ref(null);

// 删除文件 - 使用 store 的统一方法
function handleRemoveFile(fileId) {
  store.removeFile(fileId);
}

// 触发文件选择
const triggerFileUpload = () => {
  fileInputRef.value?.click();
};

// 获取缩略图 URL（回填文件使用代理 URL 解决 CORS）
const getThumbnailUrl = (file) => {
  const url = file.preview || file.url;
  if (!url) return '';

  // 如果是 OSS 原始 URL，转换为代理 URL
  if (url.includes('oss-cn-shenzhen') || url.includes('yc-tuchuang')) {
    return `/api/proxy/oss?url=${encodeURIComponent(url)}`;
  }
  return url;
};

// 获取最大文件数量（图片+视频）
const getMaxFileCount = () => {
  if (store.scenario === SCENARIOS.TEXT_TO_VIDEO) {
    return 2; // 图生视频最多2个（首尾帧）
  } else if (store.scenario === SCENARIOS.MULTIMODAL) {
    // 多模态参考：图片(0~9) + 视频(0~3)，总共最多12个文件
    return 12;
  }
  return 10; // 其他场景设置一个合理的上限
};

// 处理文件选择
const handleFileSelect = async (event) => {
  const files = Array.from(event.target.files || []);

  // 统计当前已上传的图片和视频数量（从 store 获取）
  const currentImageCount = store.referenceFiles.filter(f => f.type === 'image').length;
  const currentVideoCount = store.referenceFiles.filter(f => f.type === 'video').length;
  const currentAudioCount = store.referenceFiles.filter(f => f.type === 'audio').length;
  let hasError = false;

  // 第一步：验证文件数量
  for (const file of files) {
    // 验证文件类型
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/') && !file.type.startsWith('audio/')) {
      if (!hasError) {
        hasError = true;
        ElMessage.error('仅支持图片、视频和音频文件');
      }
      continue;
    }

    // 根据场景验证文件数量限制
    if (store.scenario === SCENARIOS.TEXT_TO_VIDEO) {
      if (file.type.startsWith('image/') && currentImageCount + files.filter(f => f.type.startsWith('image/')).length > 2) {
        if (!hasError) {
          hasError = true;
          ElMessage.error('图生视频场景最多上传2张图片作为首尾帧');
        }
      }
    } else if (store.scenario === SCENARIOS.MULTIMODAL) {
      if (file.type.startsWith('image/')) {
        const newImageCount = currentImageCount + files.filter(f => f.type.startsWith('image/')).length;
        if (newImageCount > 9) {
          if (!hasError) {
            hasError = true;
            ElMessage.error('多模态参考场景最多上传9张图片');
          }
        }
      } else if (file.type.startsWith('video/')) {
        const newVideoCount = currentVideoCount + files.filter(f => f.type.startsWith('video/')).length;
        if (newVideoCount > 3) {
          if (!hasError) {
            hasError = true;
            ElMessage.error('多模态参考场景最多上传3个参考视频');
          }
        }
      } else if (file.type.startsWith('audio/')) {
        const newAudioCount = currentAudioCount + files.filter(f => f.type.startsWith('audio/')).length;
        if (newAudioCount > 3) {
          if (!hasError) {
            hasError = true;
            ElMessage.error('多模态参考场景最多上传3个参考音频');
          }
        }
      }
    }
  }

  if (hasError) {
    event.target.value = '';
    return;
  }

  // 第二步：并行上传所有文件
  for (const file of files) {
    const fileType = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'audio';
    const fileId = store.generateFileId();

    // 添加文件到 store（初始状态为上传中）
    store.addFile({
      id: fileId,
      type: fileType,
      name: file.name,
      size: file.size,
      uploading: true,
      preview: URL.createObjectURL(file),
    });

    try {
      let uploadedUrl = null;

      if (fileType === 'image') {
        // 上传图片
        await store.uploadReferenceImage(file, -1, fileId);
        // 从 store 获取上传后的 URL
        const uploadedFile = store.referenceImageFiles.find(f => f.id === fileId);
        if (uploadedFile?.url) {
          uploadedUrl = uploadedFile.url;
        }
      } else {
        // 上传音频/视频
        const { uploadFile } = await import('../api/uploadAPI');
        const result = await uploadFile(file);

        if (result.success) {
          uploadedUrl = result.url;
        } else {
          store.updateFile(fileId, { error: result.error || '上传失败', uploading: false });
          ElMessage.error(`文件 ${file.name} 上传失败：${result.error || '未知错误'}`);
          continue;
        }
      }

      if (uploadedUrl) {
        store.updateFile(fileId, { url: uploadedUrl, uploading: false });
      } else {
        store.updateFile(fileId, { uploading: false });
      }
    } catch (error) {
      store.updateFile(fileId, { error: error.message, uploading: false });
      ElMessage.error(`文件 ${file.name} 上传失败：${error.message}`);
    }
  }

  // 清空input以便可以重复选择同一文件
  event.target.value = '';
};

// 移除文件 - 使用 store 的统一方法
const removeFile = async (fileId) => {
  const file = store.getFile(fileId);

  // 删除 OSS 文件
  if (file?.url) {
    try {
      const { deleteFile } = await import('../api/uploadAPI');
      await deleteFile(file.url);
    } catch (e) {
      console.warn('OSS 文件删除失败:', e);
    }
  }

  // 从 store 中删除
  store.removeFile(fileId);
};

// 场景选择标签
const selectedSceneLabel = computed(() => {
  const map = {
    [SCENARIOS.MULTIMODAL]: '全能参考',
    [SCENARIOS.EDIT]: '编辑视频',
    [SCENARIOS.EXTEND]: '延长视频',
    [SCENARIOS.TEXT_TO_VIDEO]: '文本生视频',
  };
  return map[store.scenario] || '全能参考';
});

// 模型选择标签
const selectedModelLabel = computed(() => {
  if (!store.model) return 'Seedance 2.0';
  if (store.model === 'ep-20260307130821-xw5wf') return 'Seedance 2.0 Fast';
  if (store.model === 'ep-20260307130721-bx7tv') return 'Seedance 2.0';
  return 'Seedance 2.0';
});

// 场景选择处理
const handleSceneSelect = (command) => {
  const scenarioMap = {
    'multimodal': SCENARIOS.MULTIMODAL,
    'edit': SCENARIOS.EDIT,
    'extend': SCENARIOS.EXTEND,
    'text_to_video': SCENARIOS.TEXT_TO_VIDEO,
  };
  const scenario = scenarioMap[command];
  if (scenario) {
    store.updateScenarioDefaults(scenario);
  }
};

// 模型选择处理
const handleModelSelect = (command) => {
  if (command === 'seedance-2.0-fast') {
    store.model = 'ep-20260307130821-xw5wf';
  } else if (command === 'seedance-2.0') {
    store.model = 'ep-20260307130721-bx7tv';
  }
};

// 比例选择处理
const handleRatioSelect = (command) => {
  store.ratio = command;
};

// 时长选择处理
const handleDurationSelect = (command) => {
  store.duration = parseInt(command);
};

// 校验图片尺寸和大小
const validateImageDimensions = (file) => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = img;
      const aspectRatio = width / height;
      const fileSize = file.size || 0;

      // 校验格式（通过 type 检查）
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/bmp', 'image/tiff', 'image/gif'];
      if (!allowedTypes.includes(file.type)) {
        resolve({ valid: false, error: `图片 ${file.name} 格式不支持，仅支持 JPEG、PNG、WEBP、BMP、TIFF、GIF` });
        return;
      }

      // 校验大小（30MB）
      if (fileSize > 30 * 1024 * 1024) {
        resolve({ valid: false, error: `图片 ${file.name} 大小超过 30MB` });
        return;
      }

      // 校验宽度 (300, 6000)
      if (width < 300 || width > 6000) {
        resolve({ valid: false, error: `图片 ${file.name} 宽度超出范围，需在 300-6000px 之间（当前：${width}px）` });
        return;
      }

      // 校验高度 (300, 6000)
      if (height < 300 || height > 6000) {
        resolve({ valid: false, error: `图片 ${file.name} 高度超出范围，需在 300-6000px 之间（当前：${height}px）` });
        return;
      }

      // 校验宽高比 (0.4, 2.5)
      if (aspectRatio < 0.4 || aspectRatio > 2.5) {
        resolve({ valid: false, error: `图片 ${file.name} 宽高比超出范围，需在 0.4-2.5 之间（当前：${aspectRatio.toFixed(2)}）` });
        return;
      }

      resolve({ valid: true });
    };
    img.onerror = () => {
      resolve({ valid: false, error: `无法读取图片 ${file.name}，请检查文件是否损坏` });
    };
    img.src = file.preview || file.url;
  });
};

// 生成视频
const handleGenerate = async () => {
  if (!store.text.trim()) {
    ElMessage.error('请输入提示词');
    return;
  }
  if (!store.model) {
    ElMessage.error('请选择模型');
    return;
  }

  // 前端校验：检查是否有上传失败的文件
  const failedUploads = store.referenceFiles.filter(f => f.error);
  if (failedUploads.length > 0) {
    ElMessage.error('存在上传失败的参考文件，请重新上传');
    return;
  }

  // 前端校验：检查是否有无效的 URL
  const invalidFiles = store.referenceFiles.filter(f => {
    return f.type === 'image' && !f.url && !f.preview;
  });
  if (invalidFiles.length > 0) {
    ElMessage.error('存在无效的参考文件，请重新上传');
    return;
  }

  // 前端校验：检查图片数量限制
  const imageFiles = store.referenceFiles.filter(f => f.type === 'image');
  const videoCount = store.referenceFiles.filter(f => f.type === 'video').length;
  const audioCount = store.referenceFiles.filter(f => f.type === 'audio').length;

  if (store.scenario === SCENARIOS.TEXT_TO_VIDEO) {
    if (imageFiles.length !== 2) {
      ElMessage.error('图生视频场景需要上传2张图片作为首尾帧');
      return;
    }
  } else if (store.scenario === SCENARIOS.MULTIMODAL) {
    // 多模态参考：图片(0~9) + 视频(0~3) + 音频(0~3)
    if (imageFiles.length > 9) {
      ElMessage.error('多模态参考场景最多上传9张图片');
      return;
    }
    if (videoCount > 3) {
      ElMessage.error('多模态参考场景最多上传3个参考视频');
      return;
    }
    if (audioCount > 3) {
      ElMessage.error('多模态参考场景最多上传3个参考音频');
      return;
    }

    // 不可单独输入音频，应至少包含 1 个参考视频或图片
    const hasImage = imageFiles.length > 0;
    const hasVideo = videoCount > 0;
    const hasAudio = audioCount > 0;
    const hasText = store.text.trim().length > 0;

    if (hasAudio && !hasImage && !hasVideo) {
      ElMessage.error('不可单独输入音频，应至少包含 1 个参考视频或图片');
      return;
    }

    // 必须有至少一种媒体或文本提示词
    if (!hasImage && !hasVideo && !hasAudio && !hasText) {
      ElMessage.error('请至少添加文本提示词或一种参考媒体（图片、视频或音频）');
      return;
    }
  }

  // 前端校验：严格检查所有图片的尺寸、格式和大小
  for (let i = 0; i < imageFiles.length; i++) {
    const file = imageFiles[i];
    console.log('[DEBUG] 校验图片', i, 'file:', file);

    // 如果没有 file 对象（历史回填的文件），跳过客户端校验
    if (!file.file) {
      console.log('[DEBUG] 图片', i, '是历史回填文件，跳过客户端校验');
      continue;
    }

    // 获取图片源（优先用 preview，其次用 url）
    const imgSrc = file.preview || file.url;
    console.log('[DEBUG] 校验图片', i, 'imgSrc:', imgSrc);
    if (!imgSrc) {
      ElMessage.error(`图片 ${file.name || '未知'} 缺少预览或URL`);
      return;
    }

    // 创建图片对象来获取尺寸
    const validation = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        console.log('[DEBUG] 图片加载成功', i, imgSrc);
        const { width, height } = img;
        const aspectRatio = width / height;
        const fileSize = file.file ? file.file.size : 0;

        // 校验格式（通过 type 检查）- 优先使用原始文件的 type，其次使用存储的 type
        const fileType = file.file?.type || file.type || '';
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/bmp', 'image/tiff', 'image/gif'];

        // 如果没有 file 对象（历史回填的文件），说明已经上传成功，跳过格式检查
        // 如果有 file 对象，检查格式是否在允许列表中
        if (file.file) {
          const isImageType = fileType === 'image' || fileType.startsWith('image/');
          if (!isImageType || !allowedTypes.includes(fileType)) {
            resolve({ valid: false, error: `图片 ${file.name || file.file?.name || '未知'} 格式不支持，仅支持 JPEG、PNG、WEBP、BMP、TIFF、GIF` });
            return;
          }
        }

        // 校验本地文件大小（30MB）
        if (file.file && fileSize > 30 * 1024 * 1024) {
          resolve({ valid: false, error: `图片 ${file.name || file.file?.name || '未知'} 大小超过 30MB` });
          return;
        }

        // 校验宽度 (300, 6000)
        if (width < 300 || width > 6000) {
          resolve({ valid: false, error: `图片 ${file.name || file.file?.name || '未知'} 宽度超出范围，需在 300-6000px 之间（当前：${width}px）` });
          return;
        }

        // 校验高度 (300, 6000)
        if (height < 300 || height > 6000) {
          resolve({ valid: false, error: `图片 ${file.name || file.file?.name || '未知'} 高度超出范围，需在 300-6000px 之间（当前：${height}px）` });
          return;
        }

        // 校验宽高比 (0.4, 2.5)
        if (aspectRatio < 0.4 || aspectRatio > 2.5) {
          resolve({ valid: false, error: `图片 ${file.name || file.file?.name || '未知'} 宽高比超出范围，需在 0.4-2.5 之间（当前：${aspectRatio.toFixed(2)}）` });
          return;
        }

        resolve({ valid: true });
      };
      img.onerror = () => {
        console.log('[DEBUG] 图片加载失败', i, 'src:', img.src);
        resolve({ valid: false, error: `无法读取第 ${i + 1} 张图片，请检查图片是否损坏` });
      };
      img.src = imgSrc;
    });

    if (!validation.valid) {
      ElMessage.error(validation.error);
      return;
    }
  }

  // 点击生成时提示
  ElMessage.success('提交成功，视频生成中...');

  // 打印最终的素材列表
  const validFiles = store.getValidFilesForSubmit();
  console.log('========== 最终素材列表 ==========');
  console.log('图片:', validFiles.images.length, validFiles.images);
  console.log('音频:', validFiles.audios.length, validFiles.audios);
  console.log('视频:', validFiles.videos.length, validFiles.videos);
  console.log('==================================');

  // 使用 store 的方法提交
  await store.submitVideo();
};

// 清理预览URL - 已移至 store 管理
onBeforeUnmount(() => {
  // Store 会自动清理
});
</script>

<style scoped>
/* 参考图上传规范提示 */
.upload-tips {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: linear-gradient(135deg, #fdf6e3 0%, #fef9e7 100%);
  border-bottom: 1px solid #f0e6d2;
  font-size: 13px;
  color: #b8860b;
}

.upload-tips .el-icon {
  color: #daa520;
  font-size: 16px;
  flex-shrink: 0;
}

/* 工作台容器 - 固定在底部 */
.workbench-container {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: #ffffff;
  border-top: 2px solid #e0e0e0;
  box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.1);
  z-index: 1000;
  height: 220px;
  overflow: hidden;
  width: 1250px;
  margin: 0 auto;
  opacity: 0.9;
  display: flex;
  flex-direction: column;
}

.workbench-content {
  flex: 1;
  width: 1200px;
  margin: 0 auto;
  padding: .8rem;
  overflow: hidden;
}

/* 上半部分：文件上传 + 提示词输入 */
.top-section {
  display: flex;
  gap: 1.5rem;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  margin-bottom: 1rem;
}

/* 左侧：文件上传区域 */
.upload-section {
  flex: 0 0 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  /* 一行3个图片，每个58px，间隔5px，加上padding */
  width: calc(64px * 5 + 5px * 2 + 5px * 2);
  background: #f3f3f3;
  padding: 5px;
}

.uploaded-files {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  width: 100%;
  max-height: 80px;
  overflow-y: auto;
  overflow-x: hidden;
}

.upload-area {
  width: 58px;
  height: 58px;
  border: 2px dashed #d0d0d0;
  border-radius: 8px;
  background: #f5f5f5;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.3s;
  flex-shrink: 0;
}

.upload-area:hover {
  border-color: #409eff;
  background: #f0f9ff;
}

.upload-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

.upload-icon {
  font-size: 1.5rem;
  color: #999;
}

.upload-text {
  font-size: 0.75rem;
  color: #666;
}

.hidden-input {
  display: none;
}

.file-preview {
  position: relative;
  width: 58px;
  height: 58px;
  border-radius: 4px;
  overflow: hidden;
  flex-shrink: 0;
  border: 1px solid #e0e0e0;
}

.preview-img,
.preview-video,
.preview-audio {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.preview-audio {
  background: #f5f5f5;
  display: flex;
  align-items: center;
  justify-content: center;
}

.remove-btn {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 20px;
  height: 20px;
  background: rgba(0, 0, 0, 0.6);
  color: white;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  z-index: 100;
}

.remove-btn:hover {
  background: rgba(0, 0, 0, 0.8);
}

.uploading-overlay,
.error-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 1.5rem;
}

.error-overlay {
  background: rgba(245, 108, 108, 0.8);
  pointer-events: none; /* 允许点击下面的图片 */
}

/* 上传错误徽章（小图标，不遮挡预览） */
.upload-error-badge {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  background: rgba(245, 108, 108, 0.9);
  color: white;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  z-index: 11;
  cursor: help;
}

/* 右侧：提示词输入 */
.prompt-section {
  flex: 1 1 auto;
  min-width: 0;
  display: flex !important;
  flex-direction: column;
}

.prompt-label {
  display: block;
  font-size: 0.875rem;
  color: #333;
  margin-bottom: 0.5rem;
  font-weight: 500;
  flex-shrink: 0;
}

.prompt-input {
  width: 100%;
  flex: 1 1 auto;
  min-height: 0;
}

/* 确保 Element Plus textarea 填满容器 */
:deep(.prompt-input .el-textarea__inner) {
  height: 100% !important;
  resize: vertical;
  border: 1px solid #e0e0e0;
}

/* 下半部分：工作台控制栏 */
.workbench-bar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0;
  border-top: 1px solid #e0e0e0;
  flex-shrink: 0;
  min-height: 60px;
}

.control-item {
  flex-shrink: 0;
}

.control-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.875rem;
  color: #333;
  transition: all 0.3s;
  white-space: nowrap;
}

.control-btn:hover {
  border-color: #409eff;
  color: #409eff;
}

.control-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.control-icon {
  font-size: 1rem;
  color: #409eff;
}

.arrow-down {
  font-size: 0.75rem;
  color: #999;
}

.check-icon {
  color: #409eff;
  margin-right: 0.5rem;
}


/* @ 符号 */
.at-symbol {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 50%;
  font-size: 1rem;
  color: #333;
  cursor: pointer;
  flex-shrink: 0;
}

.notification-dot {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 6px;
  height: 6px;
  background: #409eff;
  border-radius: 50%;
  border: 1px solid white;
}

/* 积分显示 */
.credits-display {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.875rem;
  color: #333;
  flex-shrink: 0;
}

.diamond-icon {
  font-size: 0.875rem;
  color: #333;
}

/* 生成按钮 - 黑色圆形 */
.generate-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #000000;
  border: none;
  color: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.2rem;
  transition: all 0.3s;
  flex-shrink: 0;
  margin-left: auto;
}

.generate-btn:hover:not(:disabled) {
  background: #333333;
  transform: translateY(-2px);
}

.generate-btn:active:not(:disabled) {
  transform: translateY(0);
}

.generate-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.generate-btn .el-icon {
  color: white;
}

/* Element Plus 下拉菜单样式覆盖 */
:deep(.el-dropdown-menu__item) {
  display: flex;
  align-items: center;
}

:deep(.el-dropdown-menu__item.is-selected) {
  background-color: #ecf5ff;
  color: #409eff;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .workbench-bar {
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .generate-btn {
    margin-left: 0;
    width: 100%;
    border-radius: 6px;
  }
}

/* 预览弹窗样式 */
.preview-modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.preview-content {
  position: relative;
  max-width: 90%;
  max-height: 90%;
}

.preview-full-img {
  max-width: 100%;
  max-height: 90vh;
  object-fit: contain;
}

.preview-full-video,
.preview-full-audio {
  max-width: 100%;
  max-height: 80vh;
}

.preview-close-btn {
  position: absolute;
  top: -40px;
  right: 0;
  background: none;
  border: none;
  color: white;
  font-size: 2rem;
  cursor: pointer;
}
</style>
