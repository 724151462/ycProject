import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import axios from 'axios';

export const useAuthStore = defineStore('auth', () => {
  const token = ref(localStorage.getItem('authToken') || '');
  const userInfo = ref(null);

  const isLoggedIn = computed(() => !!token.value);

  function setToken(newToken) {
    token.value = newToken;
    if (newToken) {
      localStorage.setItem('authToken', newToken);
    } else {
      localStorage.removeItem('authToken');
    }
  }

  function setUserInfo(info) {
    userInfo.value = info;
  }

  function logout() {
    token.value = '';
    userInfo.value = null;
    localStorage.removeItem('authToken');
  }

  // 验证token有效性
  async function validateToken() {
    if (!token.value) return false;

    try {
      await axios.get('/api/validate', {
        headers: {
          'Authorization': `Bearer ${token.value}`
        }
      });
      return true;
    } catch (error) {
      console.error('Token验证失败:', error);
      return false;
    }
  }

  return {
    token,
    userInfo,
    isLoggedIn,
    setToken,
    setUserInfo,
    logout,
    validateToken
  };
});