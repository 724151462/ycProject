<template>
  <div class="history-item">
    <!-- 左侧：缩略图展示 -->
    <div class="thumbnail-section">
      <div class="thumbnail-grid">
        <!-- 图片 -->
        <template v-for="(img, idx) in displayImages" :key="'img-' + idx">
          <img
            :src="getMediaUrl(img)"
            :alt="'图片' + (idx + 1)"
            class="thumbnail-img"
            loading="lazy"
            @click="fillForm"
            @error="handleImageError($event, img)"
          />
        </template>

        <!-- 视频 -->
        <template v-for="(video, idx) in displayVideos" :key="'video-' + idx">
          <div class="thumbnail-video-wrapper" @click="fillForm">
            <video
              :src="getMediaUrl(video)"
              class="thumbnail-img"
              preload="metadata"
            />
            <div class="play-icon">
              <svg viewBox="0 0 24 24" width="20" height="20">
                <path fill="white" d="M8 5v14l11-7z"/>
              </svg>
            </div>
          </div>
        </template>

        <!-- 音频 -->
        <template v-for="(audio, idx) in displayAudios" :key="'audio-' + idx">
          <div class="thumbnail-audio-wrapper" @click="fillForm">
            <div class="audio-icon">
              <svg viewBox="0 0 24 24" width="24" height="24">
                <path fill="#667eea" d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
              </svg>
            </div>
            <span class="audio-label">音频{{ idx + 1 }}</span>
          </div>
        </template>

        <!-- 更多资源提示 -->
        <div v-if="totalMediaCount > 8" class="more-overlay">
          +{{ totalMediaCount - 8 }}
        </div>
      </div>
    </div>

    <!-- 中间：提示词 + 视频展示 -->
    <div class="middle-section">
      <!-- 提示词区域 -->
      <div class="prompt-container">
        <div class="prompt-label">提示词</div>
        <div class="prompt-content">{{ item.text || '无提示词' }}</div>
      </div>

      <!-- 视频预览区域 -->
      <div class="video-container">
        <video
          v-if="item.videoUrl"
          :src="item.videoUrl"
          controls
          preload="metadata"
          @error="handleVideoError"
        />
        <div v-else-if="item.status === 'processing' || item.status === 'pending'" class="processing-state">
          <div class="spinner"></div>
          <span>生成中...</span>
        </div>
        <div v-else class="error-state">
          <span>{{ item.error }}</span>
        </div>
      </div>
    </div>

    <!-- 右侧：操作按钮 -->
    <div class="action-section">
      <button @click="fillForm" class="action-btn edit-btn">
        重新编辑
      </button>
      <button
        v-if="item.status === 'completed' && item.videoUrl"
        @click="regenerate"
        :disabled="store.regeneratingTaskId === item.taskId"
        class="action-btn regenerate-btn"
      >
        {{ store.regeneratingTaskId === item.taskId ? '生成中...' : '再次生成' }}
      </button>
      <button
        @click="queryStatus"
        class="action-btn query-btn"
      >
        查询任务
      </button>
    </div>

  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { useVideoStore } from '../stores/videoStore';

const props = defineProps({
  item: {
    type: Object,
    required: true
  }
});

const store = useVideoStore();

// 获取媒体 URL
const getMediaUrl = (media) => {
  if (!media) return '';
  let url = '';
  if (typeof media === 'string') url = media;
  else if (media.url) url = media.url;
  else if (media.image_url?.url) url = media.image_url.url;
  else if (media.video_url?.url) url = media.video_url.url;
  else if (media.audio_url?.url) url = media.audio_url.url;

  // 如果是 OSS URL，使用代理
  if (url && url.includes('oss-cn-shenzhen')) {
    url = `/api/proxy/oss?url=${encodeURIComponent(url)}`;
  }

  console.log('[HistoryItem] getMediaUrl:', { media, url });
  return url;
};

// 图片列表 - 直接从 props 获取
const displayImages = computed(() => {
  const images = props.item?.referenceImages || props.item?.referenceImageFiles || [];
  console.log('[HistoryItem] displayImages count:', images.length, images);
  return images.slice(0, 4);
});

// 测试用固定图片
// const testImage = 'https://via.placeholder.com/100.png';

// 视频列表（显示前2个）
const displayVideos = computed(() => {
  const videos = props.item?.referenceVideos || [];
  console.log('[HistoryItem] displayVideos:', videos);
  return videos.slice(0, 2);
});

// 音频列表（显示前2个）
const displayAudios = computed(() => {
  const audios = props.item?.referenceAudios || [];
  console.log('[HistoryItem] displayAudios:', audios);
  return audios.slice(0, 2);
});

// 总媒体数量
const totalMediaCount = computed(() => {
  const images = props.item.referenceImages?.length || 0;
  const videos = props.item.referenceVideos?.length || 0;
  const audios = props.item.referenceAudios?.length || 0;
  return images + videos + audios;
});

// 处理视频加载错误
const handleVideoError = (e) => {
  console.error('视频加载失败:', e);
};

// 处理图片加载错误
const handleImageError = (e, img) => {
  console.error('图片加载失败 - URL:', e.target.src, 'Error type:', e.type);
  // 不隐藏图片，只记录日志
};

// 处理图片加载成功
const handleImageLoad = (e) => {
  console.log('图片加载成功:', e.target.src);
};

// 查询任务状态
const queryStatus = async () => {
  // 获取查询前的状态
  const prevStatus = props.item.status;

  // 调用查询
  await store.queryTaskOnce(props.item.taskId);

  // 获取更新后的状态（从历史列表中查找）
  const updatedItem = store.historyList.find(i => i.taskId === props.item.taskId);
  const currentStatus = updatedItem?.status || prevStatus;
  const hasResult = store.result;

  // 根据结果状态显示提示
  // 注意：store.error 的显示由 Workbench.vue 的 watch 处理，这里只显示成功/处理中/失败的状态提示
  if (hasResult && hasResult.videoUrl) {
    ElMessage.success('视频已生成完成，时效24小时，请及时下载');
    store.result = null;
  } else if (currentStatus === 'processing' || currentStatus === 'pending') {
    ElMessage.info('任务仍在处理中，请稍后再试');
  } else if (currentStatus === 'completed') {
    ElMessage.success('视频已生成完成，时效24小时，请及时下载');
  }
  // failed 状态不需要在这里显示，Workbench.vue 的 watch 会显示 store.error
};

// 再次生成
const regenerate = () => {
  store.regenerateVideoTask(props.item.taskId);
};

// 填充表单
const fillForm = () => {
  console.log('[HistoryItem] fillForm called with item:', props.item);
  store.fillFormFromHistory(props.item);
};
</script>

<style scoped>
.history-item {
  display: flex;
  height: 340px;
  background: white;
  border-radius: 12px;
  padding: 1rem;
  margin-bottom: 1rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  gap: 1rem;
}

/* 左侧缩略图区域 */
.thumbnail-section {
  width: 136px;
  flex-shrink: 0;
  overflow-y: auto;
}

.thumbnail-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  width: 150px;
}

.thumbnail-img {
  width: 66px !important;
  height: 66px !important;
  min-width: 66px !important;
  min-height: 66px !important;
  border-radius: 4px;
  object-fit: cover !important;
  object-position: center !important;
  cursor: pointer;
}

.thumbnail-video-wrapper {
  position: relative;
  width: 66px;
  height: 66px;
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
}

.thumbnail-video-wrapper .thumbnail-img {
  width: 100%;
  height: 100%;
}

.play-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 24px;
  height: 24px;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.thumbnail-audio-wrapper {
  width: 66px;
  height: 66px;
  border-radius: 4px;
  background: #f0f0f0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  gap: 4px;
}

.audio-icon {
  display: flex;
  align-items: center;
  justify-content: center;
}

.audio-label {
  font-size: 0.625rem;
  color: #666;
}

.more-overlay {
  width: 66px;
  height: 66px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f0f0f0;
  border-radius: 4px;
  color: #666;
  font-size: 0.875rem;
}

/* 中间区域 */
.middle-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
}

.prompt-container {
  height: 100px;
  overflow-y: auto;
  background: #f9f9f9;
  border-radius: 8px;
  padding: 0.75rem;
}

.prompt-label {
  font-size: 0.75rem;
  color: #999;
  margin-bottom: 0.5rem;
}

.prompt-content {
  font-size: 0.875rem;
  color: #333;
  line-height: 1.5;
  word-break: break-all;
}

.video-container {
  flex: 1;
  border-radius: 8px;
  overflow: hidden;
  background: #f5f5f5;
}

.video-container video {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.processing-state,
.error-state {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #666;
  font-size: 0.875rem;
}

.spinner {
  width: 24px;
  height: 24px;
  border: 2px solid rgba(102, 126, 234, 0.2);
  border-top-color: #667eea;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 0.5rem;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.error-state {
  color: #f56c6c;
}

/* 右侧按钮区域 */
.action-section {
  width: 100px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.action-btn {
  padding: 0.5rem;
  font-size: 0.875rem;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.3s;
  border: none;
}

.edit-btn {
  background: #667eea;
  color: white;
}

.edit-btn:hover {
  background: #5a6fd6;
}

.regenerate-btn {
  background: #67c23a;
  color: white;
}

.regenerate-btn:hover:not(:disabled) {
  background: #5daf34;
}

.query-btn {
  background: #e6a23c;
  color: white;
}

.query-btn:hover {
  background: #cf9236;
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

</style>