const fs = require('fs');
const path = require('path');

const HISTORY_FILE = path.join(__dirname, '../../data/history.json');

// 确保数据目录存在
const dataDir = path.dirname(HISTORY_FILE);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 初始化历史记录文件
if (!fs.existsSync(HISTORY_FILE)) {
  fs.writeFileSync(HISTORY_FILE, JSON.stringify([], null, 2));
}

/**
 * 读取历史记录
 */
function readHistory() {
  try {
    const data = fs.readFileSync(HISTORY_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('读取历史记录失败:', error);
    return [];
  }
}

/**
 * 保存历史记录
 */
function writeHistory(history) {
  try {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2));
    return true;
  } catch (error) {
    console.error('保存历史记录失败:', error);
    return false;
  }
}

/**
 * 添加历史记录
 */
function addHistory(record) {
  const history = readHistory();
  const newRecord = {
    id: record.id || Date.now().toString(),
    taskId: record.taskId,
    text: record.text,
    referenceImages: record.referenceImages || [],
    referenceVideos: record.referenceVideos || [],
    referenceAudios: record.referenceAudios || [],
    generateAudio: record.generateAudio,
    ratio: record.ratio,
    duration: record.duration,
    watermark: record.watermark,
    tools: record.tools || [],
    model: record.model,
    videoUrl: record.videoUrl || null,
    status: record.status || 'pending', // pending, processing, completed, failed
    createdAt: record.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  
  history.unshift(newRecord); // 最新的在前面
  writeHistory(history);
  return newRecord;
}

/**
 * 更新历史记录
 */
function updateHistory(taskId, updates) {
  const history = readHistory();
  const index = history.findIndex(item => item.taskId === taskId);
  
  if (index !== -1) {
    history[index] = {
      ...history[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    writeHistory(history);
    return history[index];
  }
  
  return null;
}

/**
 * 获取历史记录列表（分页）
 */
function getHistory(page = 1, pageSize = 10) {
  const history = readHistory();
  const start = (page - 1) * pageSize;
  const end = start + pageSize;
  const paginatedHistory = history.slice(start, end);
  
  return {
    list: paginatedHistory,
    total: history.length,
    page,
    pageSize,
    hasMore: end < history.length,
  };
}

/**
 * 根据任务ID获取历史记录
 */
function getHistoryByTaskId(taskId) {
  const history = readHistory();
  return history.find(item => item.taskId === taskId);
}

module.exports = {
  addHistory,
  updateHistory,
  getHistory,
  getHistoryByTaskId,
};
