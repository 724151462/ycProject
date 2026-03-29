<template>
  <div class="dream-generator">
    <!-- 顶部导航栏 -->
    <header class="app-header">
      <div class="header-content">
        <div class="header-text">
          <h2>禹宸智算AI视频工具</h2>
          <p>AI 视频生成工具 - 支持多模态参考、视频编辑、视频延长</p>
        </div>
        <button class="logout-btn" @click="handleLogout">
          <el-icon><SwitchButton /></el-icon>
          退出登录
        </button>
      </div>
    </header>

    <!-- 顶部筛选区域 -->
    <div class="filter-section">
      <div class="filter-controls">
        <div class="search-box">
          <input
            type="text"
            v-model="searchQuery"
            placeholder="搜索..."
            class="search-input"
          />
          <span class="search-icon">Q</span>
        </div>
        <select v-model="timeFilter" class="filter-select">
          <option value="">时间</option>
          <option value="today">今天</option>
          <option value="week">本周</option>
          <option value="month">本月</option>
        </select>
        <select v-model="videoFilter" class="filter-select">
          <option value="">视频</option>
          <option value="completed">已完成</option>
          <option value="processing">生成中</option>
          <option value="failed">失败</option>
        </select>
        <select v-model="operationFilter" class="filter-select">
          <option value="">操作</option>
          <option value="all">全部</option>
        </select>
      </div>
    </div>

    <!-- 中间：历史记录列表区域（可滚动） -->
    <div class="history-section" ref="historySection" @scroll="handleScroll">
      <div v-if="store.loadingHistory && store.historyList.length === 0" class="loading-state">
        <div class="spinner"></div>
        <p>加载中...</p>
      </div>

      <div v-else-if="store.historyList.length === 0" class="empty-state">
        <p>暂无历史记录</p>
      </div>

      <div v-else class="history-list">
        <template v-for="(group, groupIndex) in groupedHistoryList" :key="groupIndex">
          <!-- 时间分隔符 -->
          <div v-if="group.dateLabel" class="time-separator">
            {{ group.dateLabel }}
          </div>
          <!-- 该时间组的记录 -->
          <HistoryItem
            v-for="item in group.items"
            :key="item.id || item.taskId"
            :item="item"
          />
        </template>
      </div>

      <!-- 加载更多 -->
      <div v-if="store.hasMore" class="load-more-section">
        <button
          v-if="!store.loadingHistory"
          @click="store.loadMoreHistory()"
          class="load-more-btn"
        >
          加载更多
        </button>
        <div v-else class="loading-more">
          <div class="spinner small"></div>
          <span>加载中...</span>
        </div>
      </div>
    </div>

    <!-- 底部固定工作台 -->
    <Workbench />

    <!-- 回到底部按钮 -->
    <button
      v-if="showBackToBottom"
      @click="scrollToBottom"
      class="back-to-bottom-btn"
      title="回到底部"
    >
      ↓
    </button>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { useVideoStore } from '../stores/videoStore';
import { SwitchButton } from '@element-plus/icons-vue';
import HistoryItem from './HistoryItem.vue';
import Workbench from './Workbench.vue';

const router = useRouter();
const store = useVideoStore();
const historySection = ref(null);
const searchQuery = ref('');
const timeFilter = ref('');
const videoFilter = ref('');
const operationFilter = ref('');

const showBackToBottom = ref(false);

// 退出登录
const handleLogout = () => {
  localStorage.removeItem('authToken');
  router.push('/login');
};

// 获取时间标签
function getDateLabel(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  const itemDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (itemDate.getTime() === today.getTime()) {
    return '今天';
  } else if (itemDate.getTime() === yesterday.getTime()) {
    return '昨天';
  } else {
    const diffDays = Math.floor((today.getTime() - itemDate.getTime()) / (24 * 60 * 60 * 1000));
    if (diffDays <= 7) {
      return `${diffDays}天前`;
    } else {
      return date.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' });
    }
  }
}

// 分组后的历史记录列表（带时间分隔符）
const groupedHistoryList = computed(() => {
  let list = store.historyList;

  // 搜索过滤
  if (searchQuery.value.trim()) {
    const query = searchQuery.value.toLowerCase();
    list = list.filter(item =>
      item.text?.toLowerCase().includes(query) ||
      item.taskId?.toLowerCase().includes(query)
    );
  }

  // 视频状态过滤
  if (videoFilter.value) {
    list = list.filter(item => {
      if (videoFilter.value === 'completed') {
        return item.status === 'completed' && item.videoUrl;
      }
      if (videoFilter.value === 'processing') {
        return item.status === 'pending' || item.status === 'processing';
      }
      if (videoFilter.value === 'failed') {
        return item.status === 'failed';
      }
      return true;
    });
  }

  // 时间过滤（简化实现）
  if (timeFilter.value) {
    const now = new Date();
    list = list.filter(item => {
      if (!item.createdAt) return false;
      const itemDate = new Date(item.createdAt);

      if (timeFilter.value === 'today') {
        return itemDate.toDateString() === now.toDateString();
      }
      if (timeFilter.value === 'week') {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        return itemDate >= weekAgo;
      }
      if (timeFilter.value === 'month') {
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        return itemDate >= monthAgo;
      }
      return true;
    });
  }

  // 按日期分组
  const groups = [];
  let currentGroup = null;

  list.forEach(item => {
    const dateLabel = getDateLabel(item.createdAt);

    if (!currentGroup || currentGroup.dateLabel !== dateLabel) {
      currentGroup = {
        dateLabel: dateLabel,
        items: []
      };
      groups.push(currentGroup);
    }

    currentGroup.items.push(item);
  });

  return groups;
});

// 处理滚动事件
const handleScroll = () => {
  if (!historySection.value) return;

  const { scrollTop, scrollHeight, clientHeight } = historySection.value;

  // 显示/隐藏回到底部按钮
  showBackToBottom.value = scrollTop > 500;

  // 自动加载更多（滚动到底部时）
  if (scrollHeight - scrollTop - clientHeight < 100 && store.hasMore && !store.loadingHistory) {
    store.loadMoreHistory();
  }
};

// 滚动到底部
const scrollToBottom = () => {
  const workbench = document.querySelector('.workbench-container');
  if (workbench) {
    workbench.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

// 组件挂载时加载历史记录
onMounted(async () => {
  await store.fetchHistory(1, 10);
});

// 轮询更新生成中的任务状态
let pollingInterval = null;

onMounted(() => {
  // 每5秒检查一次生成中的任务
  pollingInterval = setInterval(async () => {
    const processingItems = store.historyList.filter(
      item => item.status === 'pending' || item.status === 'processing'
    );

    if (processingItems.length > 0) {
      // 刷新历史记录以更新状态
      await store.fetchHistory(1, 10);
    }
  }, 5000);
});

onBeforeUnmount(() => {
  if (pollingInterval) {
    clearInterval(pollingInterval);
  }
});
</script>

<style scoped>

/* 顶部筛选区域 */
.filter-section {
  padding: 1rem 1.5rem;
  background: white;
  border-bottom: 1px solid #e0e0e0;
  flex-shrink: 0;
  max-width: 1250px;
  width: 100%;
  margin: 0 auto;
}

.filter-controls {
  display: flex;
  gap: 1rem;
  align-items: center;
  max-width: 1200px;
  margin: 0 auto;
}

.search-box {
  position: relative;
  flex: 1;
  max-width: 300px;
}

.search-input {
  width: 100%;
  padding: 0.5rem 2.5rem 0.5rem 1rem;
  border: 2px solid #e0e0e0;
  border-radius: 8px;
  font-size: 0.9rem;
}

.search-input:focus {
  outline: none;
  border-color: #667eea;
}

.search-icon {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  color: #999;
  font-weight: bold;
  pointer-events: none;
}

.filter-select {
  padding: 0.5rem 1rem;
  border: 2px solid #e0e0e0;
  border-radius: 8px;
  font-size: 0.9rem;
  cursor: pointer;
  background: white;
}

.filter-select:focus {
  outline: none;
  border-color: #667eea;
}

/* 历史记录列表区域 */
.history-section {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 1rem;
  background: rgba(255, 255, 255, 0.9);
  max-width: 1250px;
  width: 100%;
  margin: 0 auto;
}

.history-list {
  max-width: 1200px;
  margin: 0 auto;
}

.time-separator {
  padding: 0rem 0 0.5rem 0;
  color: #666;
  font-size: 0.9rem;
  font-weight: 500;
  border-bottom: 1px solid #e0e0e0;
  margin-bottom: 1rem;
}

.loading-state,
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4rem 2rem;
  color: #666;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid rgba(102, 126, 234, 0.2);
  border-top-color: #667eea;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 1rem;
}

.spinner.small {
  width: 20px;
  height: 20px;
  border-width: 2px;
  margin-bottom: 0;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.load-more-section {
  display: flex;
  justify-content: center;
  padding: 2rem;
}

.load-more-btn {
  padding: 0.75rem 2rem;
  background: white;
  color: #667eea;
  border: 2px solid #667eea;
  border-radius: 8px;
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s;
}

.load-more-btn:hover {
  background: #f0f0ff;
}

.loading-more {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: #666;
  font-size: 0.9rem;
}

/* 回到底部按钮 */
.back-to-bottom-btn {
  position: fixed;
  bottom: 420px;
  right: 2rem;
  width: 48px;
  height: 48px;
  background: #667eea;
  color: white;
  border: none;
  border-radius: 50%;
  font-size: 1.5rem;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
  transition: all 0.3s;
  z-index: 999;
  display: flex;
  align-items: center;
  justify-content: center;
}

.back-to-bottom-btn:hover {
  background: #5568d3;
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(102, 126, 234, 0.5);
}

@media (max-width: 768px) {
  .filter-controls {
    flex-wrap: wrap;
  }

  .search-box {
    max-width: 100%;
    order: -1;
  }

  .history-section {
    padding: 1rem;
    padding-bottom: 450px;
  }

  .back-to-bottom-btn {
    bottom: 470px;
    right: 1rem;
    width: 40px;
    height: 40px;
    font-size: 1.2rem;
  }
}
</style>