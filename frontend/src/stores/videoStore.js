import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { createVideo, getVideoResult, getHistory, regenerateVideo, updateHistory } from '../api/dreamAPI';
import { uploadImage } from '../api/uploadAPI';

export const SCENARIOS = {
  MULTIMODAL: 'multimodal', // 多模态参考
  EDIT: 'edit', // 编辑视频
  EXTEND: 'extend', // 延长视频
  TEXT_TO_VIDEO: 'text_to_video', // 文本生视频
};

export const useVideoStore = defineStore('video', () => {
  // 状态
  const scenario = ref(SCENARIOS.MULTIMODAL);
  const text = ref('');
  const referenceImages = ref([]); // 存储上传后的 URL
  const referenceImageFiles = ref([]); // 存储文件对象和上传状态 [{ file: File, url: string, uploading: boolean, error: string | null, preview: string | null }]
  const referenceVideos = ref(['']);
  const referenceAudios = ref(['']);

  // 统一文件数组 - 所有类型的文件都在这里管理
  // 结构: { id, type: 'image'|'video'|'audio', url, name, size, uploading, error, preview }
  const referenceFiles = ref([]);

  // 生成唯一ID
  function generateFileId() {
    return `file-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }
  const ratio = ref('16:9');
  const duration = ref(8);
  const generateAudio = ref(true);
  // 默认关闭水印，除非用户手动开启
  const watermark = ref(false);
  const useWebSearch = ref(false);
  const model = ref('ep-20260307130721-bx7tv'); // 默认选择 Seedance 2.0
  const loading = ref(false);
  const polling = ref(false);
  const result = ref(null);
  const error = ref(null);
  const taskId = ref(null);
  
  // 历史记录相关状态
  const historyList = ref([]);
  const currentPage = ref(1);
  const hasMore = ref(false);
  const loadingHistory = ref(false);
  const regeneratingTaskId = ref(null); // 正在再次生成的任务ID

  // 计算属性
  const canSubmit = computed(() => {
    const hasUploadingImages = referenceImageFiles.value.some(item => item.uploading);
    if (loading.value || hasUploadingImages) {
      return false;
    }
    
    // 根据场景判断是否可以提交
    if (scenario.value === SCENARIOS.MULTIMODAL) {
      // 多模态参考：至少要有一种参考媒体或文本提示词
      const hasImages = referenceImages.value.some(url => url && url.trim());
      const hasVideos = referenceVideos.value.some(url => url && url.trim());
      const hasAudios = referenceAudios.value.some(url => url && url.trim());
      const hasText = text.value.trim().length > 0;
      return hasImages || hasVideos || hasAudios || hasText;
    } else if (scenario.value === SCENARIOS.TEXT_TO_VIDEO) {
      // 图生视频：至少要有图片（文本提示词可选）
      const hasImages = referenceImages.value.some(url => url && url.trim());
      return hasImages;
    } else {
      // 其他场景：至少要有文本提示词
      return text.value.trim().length > 0;
    }
  });

  // Actions
  function updateScenarioDefaults(newScenario) {
    scenario.value = newScenario;
    switch (newScenario) {
      case SCENARIOS.MULTIMODAL:
        duration.value = 11;
        watermark.value = false;
        useWebSearch.value = false;
        break;
      case SCENARIOS.EDIT:
        duration.value = 5;
        watermark.value = true;
        useWebSearch.value = false;
        break;
      case SCENARIOS.EXTEND:
        duration.value = 8;
        watermark.value = true;
        useWebSearch.value = false;
        break;
      case SCENARIOS.TEXT_TO_VIDEO:
        duration.value = 11;
        watermark.value = true;
        break;
      default:
        break;
    }
  }

  // 添加参考图片文件
  function addReferenceImageFile() {
    // 根据场景限制图片数量
    const maxImages = getMaxImageCount();
    if (referenceImageFiles.value.length >= maxImages) {
      error.value = `当前场景最多支持 ${maxImages} 张图片`;
      return;
    }

    referenceImageFiles.value.push({
      file: null,
      url: null,
      uploading: false,
      error: null,
      preview: null,
    });
  }

  // 获取当前场景允许的最大图片数量
  function getMaxImageCount() {
    if (scenario.value === SCENARIOS.TEXT_TO_VIDEO) {
      return 2; // 图生视频最多2张（首尾帧）
    } else if (scenario.value === SCENARIOS.MULTIMODAL) {
      return 9; // 多模态参考最多9张图片
    }
    return 10; // 其他场景设置一个合理的上限
  }

  // 获取当前场景允许的最大视频数量
  function getMaxVideoCount() {
    if (scenario.value === SCENARIOS.MULTIMODAL) {
      return 3; // 多模态参考最多3个视频
    } else if (scenario.value === SCENARIOS.EXTEND) {
      return 10; // 延长视频可以多个视频
    }
    return 10; // 其他场景设置一个合理的上限
  }

  // 获取当前场景允许的最大音频数量
  function getMaxAudioCount() {
    if (scenario.value === SCENARIOS.MULTIMODAL) {
      return 3; // 多模态参考最多3个音频
    }
    return 0; // 其他场景不支持音频
  }

  // 移除参考图片文件（支持按索引、URL 或 ID 删除）
  function removeReferenceImageFile(indexOrUrlOrId) {
    // 如果传入的是 ID（包含 - 的唯一标识）
    if (typeof indexOrUrlOrId === 'string' && indexOrUrlOrId.includes('-') && !indexOrUrlOrId.startsWith('http')) {
      const idToRemove = indexOrUrlOrId;
      // 从 referenceImageFiles 中按 ID 查找并移除
      const fileIndex = referenceImageFiles.value.findIndex(f => f.id === idToRemove);
      if (fileIndex !== -1) {
        if (referenceImageFiles.value[fileIndex]?.preview) {
          URL.revokeObjectURL(referenceImageFiles.value[fileIndex].preview);
        }
        referenceImageFiles.value.splice(fileIndex, 1);
        // 同时清理 referenceImages 中对应索引的项
        if (fileIndex < referenceImages.value.length) {
          referenceImages.value.splice(fileIndex, 1);
        }
      }
      return;
    }
    // 如果传入的是 URL 字符串，通过 URL 匹配删除
    if (typeof indexOrUrlOrId === 'string' && indexOrUrlOrId.startsWith('http')) {
      const urlToRemove = indexOrUrlOrId;
      // 从 referenceImages 中移除
      const imgIndex = referenceImages.value.findIndex(url => url === urlToRemove);
      if (imgIndex !== -1) {
        referenceImages.value.splice(imgIndex, 1);
      }
      // 从 referenceImageFiles 中移除
      const fileIndex = referenceImageFiles.value.findIndex(f => f.url === urlToRemove);
      if (fileIndex !== -1) {
        if (referenceImageFiles.value[fileIndex]?.preview) {
          URL.revokeObjectURL(referenceImageFiles.value[fileIndex].preview);
        }
        referenceImageFiles.value.splice(fileIndex, 1);
      }
    } else {
      // 如果传入的是索引，按索引删除
      const index = indexOrUrlOrId;
      // 清理预览 URL
      if (referenceImageFiles.value[index]?.preview) {
        URL.revokeObjectURL(referenceImageFiles.value[index].preview);
      }
      referenceImageFiles.value = referenceImageFiles.value.filter((_, i) => i !== index);
      referenceImages.value = referenceImages.value.filter((_, i) => i !== index);
    }
  }

  // 上传参考图片
  async function uploadReferenceImage(file, index, fileId) {

    // 如果没有传入 fileId，则生成唯一ID
    if (!fileId) {
      fileId = `upload-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    }

    // 如果 index 为 -1，表示新增
    if (index === -1) {
      index = referenceImageFiles.value.length;
      referenceImageFiles.value.push({
        id: fileId,
        file,
        url: null,
        uploading: true,
        error: null,
        preview: URL.createObjectURL(file), // 本地预览
      });

    } else {
      // 清理旧的预览 URL
      if (referenceImageFiles.value[index]?.preview) {
        URL.revokeObjectURL(referenceImageFiles.value[index].preview);
      }
      referenceImageFiles.value[index].file = file;
      referenceImageFiles.value[index].uploading = true;
      referenceImageFiles.value[index].error = null;
      referenceImageFiles.value[index].preview = URL.createObjectURL(file);
    }

    try {
      const result = await uploadImage(file);

      if (result.success) {
        referenceImageFiles.value[index].url = result.url;
        referenceImageFiles.value[index].uploading = false;
        // 更新 referenceImages 数组（用于提交）
        referenceImages.value[index] = result.url;

        // 同时更新 referenceFiles 数组
        const refFile = referenceFiles.value.find(f => f.id === fileId);
        if (refFile) {
          refFile.url = result.url;
          refFile.uploading = false;
        }

      } else {
        referenceImageFiles.value[index].uploading = false;
        referenceImageFiles.value[index].error = result.error;

        // 更新 referenceFiles 中的错误状态
        const refFile = referenceFiles.value.find(f => f.id === fileId);
        if (refFile) {
          refFile.uploading = false;
          refFile.error = result.error;
        }

        throw new Error(result.error);
      }
    } catch (error) {
      referenceImageFiles.value[index].uploading = false;
      referenceImageFiles.value[index].error = error.message;

      // 更新 referenceFiles 中的错误状态
      const refFile = referenceFiles.value.find(f => f.id === fileId);
      if (refFile) {
        refFile.uploading = false;
        refFile.error = error.message;
      }

      throw error;
    }
  }

  // 兼容旧的方法（保留用于视频和音频）
  function addReferenceImage() {
    addReferenceImageFile();
  }

  function removeReferenceImage(index) {
    removeReferenceImageFile(index);
  }

  function updateReferenceImage(index, value) {
    // 如果传入的是 URL，直接更新
    if (typeof value === 'string') {
      referenceImages.value[index] = value;
    }
  }

  function addReferenceVideo() {
    referenceVideos.value.push('');
  }

  function removeReferenceVideo(index) {
    referenceVideos.value = referenceVideos.value.filter((_, i) => i !== index);
  }

  function updateReferenceVideo(index, value) {
    referenceVideos.value[index] = value;
  }

  function addReferenceAudio() {
    referenceAudios.value.push('');
  }

  function removeReferenceAudio(index) {
    referenceAudios.value = referenceAudios.value.filter((_, i) => i !== index);
  }

  function updateReferenceAudio(index, value) {
    referenceAudios.value[index] = value;
  }

  function validateForm() {
    console.log('[DEBUG validateForm] scenario:', scenario.value);
    console.log('[DEBUG validateForm] referenceImages:', referenceImages.value);
    console.log('[DEBUG validateForm] referenceFiles:', referenceFiles.value);

    // 验证模型选择
    if (!model.value) {
      error.value = '请选择模型';
      return false;
    }

    // 确保所有图片都已上传完成
    const uploadingImages = referenceImageFiles.value.filter(item => item.uploading);
    if (uploadingImages.length > 0) {
      error.value = '请等待图片上传完成';
      return false;
    }

    // 统计各种参考媒体的数量
    const imageCount = referenceImages.value.filter(url => url && url.trim()).length;
    const videoCount = referenceVideos.value.filter(url => url && url.trim()).length;
    const audioCount = referenceAudios.value.filter(url => url && url.trim()).length;
    const hasImages = imageCount > 0;
    const hasVideos = videoCount > 0;
    const hasAudios = audioCount > 0;

    // 根据场景验证
    if (scenario.value === SCENARIOS.MULTIMODAL) {
      // 多模态参考：图片(0~9) + 视频(0~3) + 音频(0~3) + 文本提示词(可选)
      // 注意：不可单独输入音频，应至少包含 1 个参考视频或图片
      
      // 验证图片数量
      const maxImages = getMaxImageCount();
      if (imageCount > maxImages) {
        error.value = `多模态参考场景最多支持 ${maxImages} 张图片，当前有 ${imageCount} 张`;
        return false;
      }
      
      // 验证视频数量
      const maxVideos = getMaxVideoCount();
      if (videoCount > maxVideos) {
        error.value = `多模态参考场景最多支持 ${maxVideos} 个参考视频，当前有 ${videoCount} 个`;
        return false;
      }
      
      // 验证音频数量
      const maxAudios = getMaxAudioCount();
      if (audioCount > maxAudios) {
        error.value = `多模态参考场景最多支持 ${maxAudios} 个参考音频，当前有 ${audioCount} 个`;
        return false;
      }
      
      // 验证：不可单独输入音频，应至少包含 1 个参考视频或图片
      if (hasAudios && !hasImages && !hasVideos) {
        error.value = '多模态参考场景不可单独输入音频，应至少包含 1 个参考视频或图片';
        return false;
      }
      
      // 文本提示词可选，但至少要有一种参考媒体
      if (!hasImages && !hasVideos && !hasAudios && !text.value.trim()) {
        error.value = '多模态参考场景至少需要一种参考媒体（图片、视频或音频）或文本提示词';
        return false;
      }
      
    } else if (scenario.value === SCENARIOS.EDIT) {
      // 编辑视频：图片 + 视频（必填）
      if (!hasImages) {
        error.value = '编辑视频场景需要至少一张参考图片';
        return false;
      }
      if (!hasVideos) {
        error.value = '编辑视频场景需要至少一个参考视频';
        return false;
      }
      
    } else if (scenario.value === SCENARIOS.EXTEND) {
      // 延长视频：至少一个参考视频
      if (!hasVideos || videoCount < 1) {
        error.value = '延长视频场景需要至少一个参考视频';
        return false;
      }
      
    } else if (scenario.value === SCENARIOS.TEXT_TO_VIDEO) {
      // 图生视频-首尾帧：首帧图片 + 尾帧图片 + 文本提示词(可选)
      // 需要2张图片（首帧和尾帧）
      if (imageCount === 0) {
        error.value = '图生视频场景需要2张图片（首帧和尾帧）';
        return false;
      }
      if (imageCount !== 2) {
        error.value = '图生视频场景需要2张图片（首帧和尾帧），当前有 ' + imageCount + ' 张';
        return false;
      }
      // 文本提示词可选，但至少要有图片
    }

    return true;
  }

  async function submitVideo(files = null) {
    console.log('[DEBUG submitVideo] called');
    console.log('[DEBUG submitVideo] scenario:', scenario.value);

    error.value = null;
    result.value = null;
    loading.value = true;

    const isValid = validateForm();
    console.log('[DEBUG submitVideo] validateForm result:', isValid, 'error:', error.value);

    if (!isValid) {
      loading.value = false;
      return;
    }

    try {
      // 构建参考媒体数组
      let referenceImagesList, referenceVideosList, referenceAudiosList;

      if (files) {
        // 如果传入了 files，直接从 files 构建参数（兼容旧逻辑）
        const images = files.filter(f => f.type.startsWith('image/') && f.url);
        const audios = files.filter(f => f.type.startsWith('audio/') && f.url);
        const videos = files.filter(f => f.type.startsWith('video/') && f.url);

        referenceImagesList = images.map(f => ({ url: f.url }));
        referenceVideosList = videos.map(f => ({ url: f.url }));
        referenceAudiosList = audios.map(f => ({ url: f.url }));
      } else {
        // 使用统一文件数组
        const validFiles = getValidFilesForSubmit();
        referenceImagesList = validFiles.images;
        referenceVideosList = validFiles.videos;
        referenceAudiosList = validFiles.audios;
      }

      // 构建请求参数
      console.log('[DEBUG submitVideo] referenceImagesList:', referenceImagesList);
      const params = {
        text: text.value.trim() || '', // 允许空字符串
        referenceImages: referenceImagesList,
        referenceVideos: referenceVideosList,
        referenceAudios: referenceAudiosList,
        generateAudio: generateAudio.value,
        ratio: ratio.value,
        duration: duration.value,
        watermark: watermark.value,
        model: model.value,
        scenario: scenario.value, // 传递场景信息
      };
      console.log('[DEBUG submitVideo] params:', params);

      // 如果是文本生视频且启用了联网搜索，添加工具
      if (scenario.value === SCENARIOS.TEXT_TO_VIDEO && useWebSearch.value) {
        params.tools = [{ type: 'web_search' }];
      }
      // return debug
      const response = await createVideo(params);
      console.log('createVideo response:', response);

      if (response.success) {
        const id = response.data?.id || response.data?.taskId;
        if (id) {
          taskId.value = id;
          polling.value = true;
          
          // 刷新历史记录列表
          await fetchHistory(1, 10);
          // 开始轮询任务状态
          pollVideoResult(id);
        } else {
          error.value = '未获取到任务ID';
          loading.value = false;
        }
      } else {
        error.value = response.error || '创建任务失败';
        loading.value = false;
      }
    } catch (err) {
      error.value = err.message || '请求失败';
      loading.value = false;
    }
  }

  async function pollVideoResult(id) {
    const maxAttempts = 120; // 最多轮询120次（4分钟）
    let attempts = 0;

    const poll = async () => {
      if (attempts >= maxAttempts) {
        error.value = '任务超时，请稍后查询';
        loading.value = false;
        polling.value = false;
        return;
      }

      try {
        const response = await getVideoResult(id);
        
        if (response.success) {
          const data = response.data;
          const status = data?.status || data?.state;
          // 视频URL可能在 content.video_url 或直接 video_url
          const videoUrl = data?.content?.video_url || data?.video_url || data?.videoUrl || data?.url;
          
          if (status === 'completed' || status === 'success' || status === 'succeeded') {
            if (videoUrl) {
              result.value = { videoUrl, taskId: id };
              loading.value = false;
              polling.value = false;
              
              // 刷新历史记录
              await fetchHistory(1, 10);
            } else {
              // 继续轮询
              attempts++;
              setTimeout(poll, 3000);
            }
          } else if (status === 'failed' || status === 'error') {
            error.value = data?.error || '视频生成失败';
            loading.value = false;
            polling.value = false;
          } else {
            // 继续轮询（processing, pending 等状态）
            attempts++;
            setTimeout(poll, 3000); // 每3秒轮询一次
          }
        } else {
          attempts++;
          setTimeout(poll, 3000);
        }
      } catch (err) {
        attempts++;
        setTimeout(poll, 3000);
      }
    };

    poll();
  }

  /**
   * 单次查询任务状态（用于”查询任务”按钮）
   * @param {string} id - 任务ID
   */
  async function queryTaskOnce(id) {
    if (!id) return;
    try {
      const response = await getVideoResult(id);
      if (!response.success) {
        // 翻译错误信息
        let errorMsg = response.error;
        // 如果 error 是字符串但包含 [object Object]，需要解析
        if (typeof errorMsg === 'string' && errorMsg.includes('[object Object]')) {
          // 原始响应中的 error 对象被字符串化了，需要从 response 本身提取
          errorMsg = '请求失败，请稍后重试';
        } else if (typeof errorMsg === 'object' && errorMsg !== null) {
          // 如果 error 是对象，提取 message 属性
          errorMsg = errorMsg.message || JSON.stringify(errorMsg) || '查询任务失败';
        } else if (!errorMsg) {
          errorMsg = '查询任务失败';
        }

        if (errorMsg.includes('The request failed because the input image may contain real person')) {
          errorMsg = '请求失败，输入的图像中包含真实人物';
        }
        error.value = errorMsg;

        // 更新历史列表中的该任务状态为失败
        const index = historyList.value.findIndex(item => item.taskId === id);
        if (index !== -1) {
          historyList.value[index] = {
            ...historyList.value[index],
            status: 'failed',
            error: errorMsg,
          };
          // 同时更新后端 history.json
          await updateHistory(id, { status: 'failed', error: errorMsg });
        }
        return;
      }

      const data = response.data;
      const status = data?.status || data?.state;
      const videoUrl = data?.content?.video_url || data?.video_url || data?.videoUrl || data?.url;

      // 更新历史列表中的该任务
      const index = historyList.value.findIndex(item => item.taskId === id);
      if (index !== -1) {
        const updatedItem = {
          ...historyList.value[index],
          status: status || historyList.value[index].status,
          videoUrl: videoUrl || historyList.value[index].videoUrl,
        };
        historyList.value.splice(index, 1, updatedItem);
      } else {
        // 找不到时兜底刷新第一页历史
        await fetchHistory(1, 10);
      }

      // 如果拿到了视频链接，同时更新当前结果，方便在主界面展示
      if (status === 'completed' || status === 'success' || status === 'succeeded') {
        if (videoUrl) {
          result.value = { videoUrl, taskId: id };
        }
      } else if (status === 'failed' || status === 'error') {
        // 翻译错误信息
        let errorMsg = data?.error || '任务已失败';
        if (errorMsg.includes('The request failed because the input image may contain real person')) {
          errorMsg = '请求失败，输入的图像中包含真实人物';
        }
        error.value = errorMsg;
      }
    } catch (err) {
      error.value = err.message || '查询任务失败';
    }
  }

  function resetForm() {
    // 清理所有预览 URL
    referenceImageFiles.value.forEach(item => {
      if (item.preview) {
        URL.revokeObjectURL(item.preview);
      }
    });
    // 清理统一文件数组
    clearFiles();

    scenario.value = SCENARIOS.MULTIMODAL;
    text.value = '';
    referenceImages.value = [];
    referenceImageFiles.value = [];
    referenceVideos.value = [''];
    referenceAudios.value = [''];
    ratio.value = '16:9';
    duration.value = 8;
    generateAudio.value = true;
    // 重置时也保持水印默认关闭
    watermark.value = false;
    useWebSearch.value = false;
    model.value = null;
    error.value = null;
    result.value = null;
    taskId.value = null;
  }

  // 获取历史记录列表
  async function fetchHistory(page = 1, pageSize = 10) {
    loadingHistory.value = true;
    try {
      const response = await getHistory(page, pageSize);
      if (response.success && response.data) {
        if (page === 1) {
          historyList.value = response.data.list || [];
        } else {
          historyList.value = [...historyList.value, ...(response.data.list || [])];
        }
        currentPage.value = page;
        hasMore.value = response.data.hasMore || false;
      } else {
        error.value = response.error || '获取历史记录失败';
      }
    } catch (err) {
      error.value = err.message || '获取历史记录失败';
    } finally {
      loadingHistory.value = false;
    }
  }

  // 从历史记录填充表单
  function fillFormFromHistory(historyItem) {
    if (!historyItem) return;

    console.log('[videoStore] fillFormFromHistory called:', historyItem);
    
    text.value = historyItem.text || '';
    model.value = historyItem.model || null;
    ratio.value = historyItem.ratio || '16:9';
    duration.value = historyItem.duration || 8;
    generateAudio.value = historyItem.generateAudio !== undefined ? historyItem.generateAudio : true;
    watermark.value = historyItem.watermark !== undefined ? historyItem.watermark : true;
    useWebSearch.value = historyItem.tools?.some(tool => tool.type === 'web_search') || false;
    
    // 清理当前工作台的图片和视频
    referenceImages.value = [];
    referenceImageFiles.value.forEach(item => {
      if (item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
    referenceImageFiles.value = [];

    // 使用统一文件数组加载历史记录
    loadFilesFromHistory(historyItem);

    // 滚动到工作台
    setTimeout(() => {
      const workbench = document.querySelector('.workbench-container');
      if (workbench) {
        workbench.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  }

  // 再次生成视频
  async function regenerateVideoTask(taskId) {
    regeneratingTaskId.value = taskId;
    try {
      const response = await regenerateVideo(taskId);
      if (response.success) {
        const id = response.data?.id || response.data?.taskId;
        if (id) {
          // 刷新历史记录
          await fetchHistory(1, 10);
        }
        return response;
      } else {
        error.value = response.error || '再次生成失败';
        return response;
      }
    } catch (err) {
      error.value = err.message || '再次生成失败';
      return { success: false, error: err.message };
    } finally {
      regeneratingTaskId.value = null;
    }
  }

  // 加载更多历史记录
  async function loadMoreHistory() {
    if (!hasMore.value || loadingHistory.value) return;
    await fetchHistory(currentPage.value + 1, 10);
  }

  // ========== 统一文件管理方法 ==========

  // 添加文件到统一数组
  function addFile(fileObj) {
    referenceFiles.value.push({
      id: fileObj.id || generateFileId(),
      type: fileObj.type, // 'image' | 'video' | 'audio'
      url: fileObj.url || null,
      name: fileObj.name || '',
      size: fileObj.size || 0,
      uploading: fileObj.uploading !== undefined ? fileObj.uploading : false,
      error: fileObj.error || null,
      preview: fileObj.preview || null,
    });
  }

  // 批量添加文件
  function addFiles(fileList) {
    fileList.forEach(file => addFile(file));
  }

  // 按 ID 删除文件
  function removeFile(fileId) {
    const index = referenceFiles.value.findIndex(f => f.id === fileId);
    if (index > -1) {
      // 清理预览 URL
      if (referenceFiles.value[index].preview) {
        URL.revokeObjectURL(referenceFiles.value[index].preview);
      }
      referenceFiles.value.splice(index, 1);
    }
  }

  // 更新文件信息
  function updateFile(fileId, updates) {
    const file = referenceFiles.value.find(f => f.id === fileId);
    if (file) {
      Object.assign(file, updates);
    }
  }

  // 获取文件（按 ID）
  function getFile(fileId) {
    return referenceFiles.value.find(f => f.id === fileId);
  }

  // 清空所有文件
  function clearFiles() {
    referenceFiles.value.forEach(item => {
      if (item.preview) {
        URL.revokeObjectURL(item.preview);
      }
    });
    referenceFiles.value = [];
  }

  // 从历史记录加载文件
  function loadFilesFromHistory(historyItem) {
    clearFiles();

    const convertOssUrl = (url) => {
      if (!url) return url;
      if (url.includes('/api/proxy/oss')) return url;
      if (url.includes('oss-cn-shenzhen')) {
        return `/api/proxy/oss?url=${encodeURIComponent(url)}`;
      }
      return url;
    };

    // 加载图片
    const images = historyItem.referenceImages || [];
    images.forEach((img, index) => {
      let url = '';
      if (typeof img === 'string') {
        url = img;
      } else if (img && typeof img === 'object') {
        url = img.url || img.image_url?.url || '';
        if (!url && img.image_url && typeof img.image_url === 'object') {
          url = img.image_url.url || '';
        }
      }

      // 如果是代理 URL，解码回原始 URL
      if (url && url.includes('/api/proxy/oss?url=')) {
        try {
          const match = url.match('/api/proxy/oss\\?url=(.+)');
          if (match) {
            url = decodeURIComponent(match[1]);
          }
        } catch (e) {
          console.warn('解码代理 URL 失败:', e);
        }
      }

      if (url) {
        addFile({
          id: generateFileId(),
          type: 'image',
          url: url,
          name: `image_${index}`,
        });
      }
    });

    // 加载视频
    const videos = historyItem.referenceVideos || [];
    videos.forEach((video, index) => {
      let url = '';
      if (typeof video === 'string') {
        url = video;
      } else if (video && typeof video === 'object') {
        url = video.url || '';
      }

      // 如果是代理 URL，解码回原始 URL
      if (url && url.includes('/api/proxy/oss?url=')) {
        try {
          const match = url.match('/api/proxy/oss\\?url=(.+)');
          if (match) {
            url = decodeURIComponent(match[1]);
          }
        } catch (e) {
          console.warn('解码代理 URL 失败:', e);
        }
      }

      if (url) {
        addFile({
          id: generateFileId(),
          type: 'video',
          url: url,
          name: `video_${index}`,
        });
      }
    });

    // 加载音频
    const audios = historyItem.referenceAudios || [];
    audios.forEach((audio, index) => {
      let url = '';
      if (typeof audio === 'string') {
        url = audio;
      } else if (audio && typeof audio === 'object') {
        url = audio.url || '';
      }

      // 如果是代理 URL，解码回原始 URL
      if (url && url.includes('/api/proxy/oss?url=')) {
        try {
          const match = url.match('/api/proxy/oss\\?url=(.+)');
          if (match) {
            url = decodeURIComponent(match[1]);
          }
        } catch (e) {
          console.warn('解码代理 URL 失败:', e);
        }
      }

      if (url) {
        addFile({
          id: generateFileId(),
          type: 'audio',
          url: url,
          name: `audio_${index}`,
        });
      }
    });
  }

  // 获取用于提交的有效文件（过滤掉上传中/有错误的）
  function getValidFilesForSubmit() {
    const result = {
      images: referenceFiles.value.filter(f => f.type === 'image' && f.url && !f.error && !f.uploading).map(f => {
        console.log('[DEBUG getValidFilesForSubmit] image file:', f);
        return { url: f.url };
      }),
      videos: referenceFiles.value.filter(f => f.type === 'video' && f.url && !f.error && !f.uploading).map(f => ({ url: f.url })),
      audios: referenceFiles.value.filter(f => f.type === 'audio' && f.url && !f.error && !f.uploading).map(f => ({ url: f.url })),
    };
    console.log('[DEBUG getValidFilesForSubmit] result:', result);
    return result;
  }

  return {
    // 状态
    scenario,
    text,
    referenceImages,
    referenceImageFiles,
    referenceVideos,
    referenceAudios,
    ratio,
    duration,
    generateAudio,
    watermark,
    useWebSearch,
    model,
    loading,
    polling,
    result,
    error,
    taskId,
    // 历史记录相关状态
    historyList,
    currentPage,
    hasMore,
    loadingHistory,
    regeneratingTaskId,
    // 计算属性
    canSubmit,
    // Actions
    updateScenarioDefaults,
    addReferenceImage,
    addReferenceImageFile,
    removeReferenceImage,
    removeReferenceImageFile,
    updateReferenceImage,
    uploadReferenceImage,
    addReferenceVideo,
    removeReferenceVideo,
    updateReferenceVideo,
    addReferenceAudio,
    removeReferenceAudio,
    updateReferenceAudio,
    getMaxImageCount,
    getMaxVideoCount,
    getMaxAudioCount,
    validateForm,
    submitVideo,
    resetForm,
    fetchHistory,
    fillFormFromHistory,
    regenerateVideoTask,
    loadMoreHistory,
    queryTaskOnce,
    // 统一文件管理
    referenceFiles,
    addFile,
    addFiles,
    removeFile,
    updateFile,
    getFile,
    clearFiles,
    loadFilesFromHistory,
    getValidFilesForSubmit,
    generateFileId,
  };
});
