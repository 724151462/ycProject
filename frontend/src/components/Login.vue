<template>
  <div class="login-wrapper">
    <div class="login-header">
      <h1>禹宸AIGC工具站</h1>
    </div>
    <div class="login-container">
      <div class="login-form">
        <p>用户登录</p>
        <el-alert
          v-if="error"
          :title="error"
          type="error"
          show-icon
          :closable="false"
          style="margin-bottom: 20px;"
        />
        <el-form :model="loginForm" :rules="rules" ref="loginFormRef" @submit.prevent="handleLogin">
          <el-form-item prop="username">
            <el-input
              v-model="loginForm.username"
              placeholder="用户名"
              size="large"
              :prefix-icon="User"
            />
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="loginForm.password"
              type="password"
              placeholder="密码"
              size="large"
              :prefix-icon="Lock"
              @keyup.enter="handleLogin"
            />
          </el-form-item>
          <el-form-item>
            <el-button
              type="primary"
              size="large"
              @click="handleLogin"
              :loading="loading"
              style="width: 100%;"
            >
              {{ loading ? '登录中...' : '登录' }}
            </el-button>
          </el-form-item>
        </el-form>
        <div class="login-footer">
          <el-link href="/forgot-password" :underline="false">忘记密码?</el-link>
          <span style="margin: 0 10px;">|</span>
          <el-link href="/register" :underline="false">注册账户</el-link>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { User, Lock } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import axios from 'axios';

const router = useRouter();
const route = useRoute();

const loading = ref(false);
const loginFormRef = ref();

const loginForm = reactive({
  username: '',
  password: ''
});

const rules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' }
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码长度至少6位', trigger: 'blur' }
  ]
};

const error = ref('');

// 检查是否已登录，如果已登录则重定向到首页
onMounted(async () => {
  if (localStorage.getItem('authToken')) {
    try {
      await axios.get('/api/validate', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        }
      });
      const from = route.query.redirect || '/';
      router.push(from);
    } catch (err) {
      console.log('Token validation failed, user needs to log in');
    }
  }
});

const handleLogin = async () => {
  try {
    await loginFormRef.value.validate();
    loading.value = true;
    error.value = '';

    // 调用登录API
    const response = await axios.post('/api/login', {
      username: loginForm.username,
      password: loginForm.password
    });

    // 存储token
    localStorage.setItem('authToken', response.data.token);

    // 获取来源页面，登录后重定向
    const from = route.query.redirect || '/';
    router.push(from);

    ElMessage.success('登录成功');
  } catch (err) {
    if (err.response) {
      error.value = err.response.data.message || '用户名或密码错误';
      ElMessage.error(err.response.data.message || '登录失败');
    } else if (err.request) {
      error.value = '网络错误，请稍后重试';
      ElMessage.error('网络错误，请稍后重试');
    } else if (err.errors) {
      // Element Plus 表单验证错误
      return;
    }
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
.login-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 100vh;
}

.login-header {
  margin-top: 3rem;
  margin-bottom: 1.5rem;
}

.login-header h1 {
  color: #c5863e;
  font-size: 1.8rem;
  font-weight: 600;
}

.login-container {
  display: flex;
  justify-content: center;
  align-items: center;
  margin-top: 150px;
}

.login-form {
  font-size: 1.8rem;
  font-weight: 600;
}

.login-form {
  background: white;
  padding: 2rem;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  width: 100%;
  max-width: 400px;
}

.login-form h2,
.login-form p {
  text-align: center;
  margin-bottom: 1.5rem;
  color: #333;
}

.login-footer {
  text-align: center;
  margin-top: 1rem;
}
</style>