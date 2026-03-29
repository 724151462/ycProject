<template>
  <div class="dashboard">
    <div class="dashboard-header">
      <h1>欢迎使用禹宸智算</h1>
      <p>AI 视频生成平台</p>
    </div>

    <div class="dashboard-content">
      <div class="feature-card" @click="goToDreamGenerator">
        <div class="feature-icon">
          <span>+</span>
        </div>
        <h3>创建新任务</h3>
        <p>开始一个新的 AI 视频生成任务</p>
      </div>

      <div class="feature-card">
        <div class="feature-icon">
          <span>📋</span>
        </div>
        <h3>我的历史</h查看和管理已生成的视频</h3>
      </div>
    </div>

    <div class="dashboard-actions">
      <el-button type="primary" size="large" @click="goToDreamGenerator">
        开始创作
      </el-button>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router';

const router = useRouter();

const goToDreamGenerator = () => {
  router.push('/dream');
};
</script>

<style scoped>
.dashboard {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.dashboard-header {
  text-align: center;
  margin-bottom: 3rem;
}

.dashboard-header h1 {
  font-size: 2.5rem;
  margin-bottom: 0.5rem;
}

.dashboard-header p {
  font-size: 1.2rem;
  opacity: 0.9;
}

.dashboard-content {
  display: flex;
  gap: 2rem;
  margin-bottom: 3rem;
}

.feature-card {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  padding: 2rem;
  width: 200px;
  text-align: center;
  cursor: pointer;
  transition: all 0.3s;
}

.feature-card:hover {
  background: rgba(255, 255, 255, 0.2);
  transform: translateY(-5px);
}

.feature-icon {
  font-size: 2rem;
  margin-bottom: 1rem;
}

.feature-card h3 {
  font-size: 1.1rem;
  margin-bottom: 0.5rem;
}

.feature-card p {
  font-size: 0.9rem;
  opacity: 0.8;
}

.dashboard-actions {
  margin-top: 2rem;
}

.dashboard-actions .el-button {
  padding: 1rem 3rem;
  font-size: 1.1rem;
}
</style>