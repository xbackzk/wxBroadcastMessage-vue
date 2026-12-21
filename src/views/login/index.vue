<template>
  <div class="login-page">
    <video ref="videoRef" class="login-video" :src="videoSrc" autoplay muted loop playsinline preload="auto"></video>
    <div class="login-card">
      <div class="brand">
        <img :src="wechatLogo" alt="微信" class="brand-logo" />
        <h1>微信群发控制台</h1>
      </div>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        class="login-form"
        label-position="top"
        @keyup.enter="submit"
      >
        <el-form-item label="用户名" prop="username">
          <el-input
            v-model="form.username"
            placeholder="请输入用户名"
            :prefix-icon="User"
            autofocus
            clearable
            class="fluid-input"
          />
        </el-form-item>

        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            :prefix-icon="Lock"
            show-password
            class="fluid-input"
          />
        </el-form-item>

        <el-button
          type="primary"
          class="fluid-submit"
          :loading="loading"
          @click="submit"
        >
          {{ loading ? '登录中…' : '登录' }}
        </el-button>
      </el-form>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { User, Lock } from '@/components/icons/muiIcons'
import wechatLogo from '@/assets/wechat-logo.svg'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const route = useRoute()
const store = useUserStore()
const formRef = ref()
const videoRef = ref()
const loading = ref(false)
const videoSrc = `${import.meta.env.BASE_URL}login-bg.mp4`
const form = reactive({ username: '', password: '' })
const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

onMounted(async () => {
  const video = videoRef.value
  if (!video) return
  video.muted = true
  video.volume = 0
  try {
    await video.play()
  } catch {
    // 浏览器可能等用户首次交互后才允许自动播放，静音循环会继续由 video 元素接管
  }
})

/** 登录成功回到来时的页面；直接打开登录页的就去群台账 */
async function submit() {
  await formRef.value.validate()
  loading.value = true
  try {
    await store.login(form)
    router.replace(String(route.query.redirect || '/groups'))
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  position: relative;
  min-height: 100vh;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(16px, 3vw, 48px);
  overflow: hidden;
  background: transparent;
  isolation: isolate;
}

.login-video {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  object-fit: cover;
  z-index: 0;
  pointer-events: none;
  background: #0b1730;
}

/* 半透明卡片：保留视频画面，只做很淡的玻璃层和文字阴影保证可读 */
.login-card {
  position: relative;
  z-index: 1;
  width: min(92vw, clamp(340px, 30vw, 460px));
  padding: clamp(28px, 3.2vw, 44px) clamp(24px, 3vw, 42px);
  border-radius: clamp(12px, 1.1vw, 18px);
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.34);
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.10);
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-bottom: clamp(22px, 2.4vw, 34px);
}

.brand-logo {
  width: clamp(46px, 3.8vw, 60px);
  height: clamp(46px, 3.8vw, 60px);
  display: block;
  margin-bottom: clamp(12px, 1.2vw, 16px);
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.2));
}

.brand h1 {
  margin: 0;
  font-size: clamp(20px, 1.65vw, 26px);
  font-weight: 700;
  color: #ffffff;
  letter-spacing: 0.02em;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.45);
}

.login-form {
  width: 100%;
}

.login-form :deep(.el-form-item) {
  margin-bottom: clamp(16px, 1.6vw, 24px);
}

.login-form :deep(.el-form-item__label) {
  font-size: clamp(13px, 0.95vw, 15px);
  font-weight: 600;
  color: #ffffff;
  padding-bottom: clamp(5px, 0.5vw, 8px);
  line-height: 1.4;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.45);
}

.fluid-input {
  width: 100%;
  --el-input-height: clamp(42px, 3.1vw, 54px);
}

.fluid-input :deep(.el-input__wrapper) {
  width: 100%;
  height: clamp(42px, 3.1vw, 54px);
  padding: 0 clamp(12px, 1.1vw, 18px);
  border-radius: clamp(8px, 0.75vw, 12px);
  background: rgba(255, 255, 255, 0.10);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.34) inset;
  transition: all 0.2s ease;
}

.fluid-input :deep(.el-input__wrapper:hover) {
  background: rgba(255, 255, 255, 0.16);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.6) inset;
}

.fluid-input :deep(.el-input__wrapper.is-focus) {
  background: rgba(255, 255, 255, 0.18);
  box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.9) inset, 0 0 0 3px rgba(255, 255, 255, 0.12) !important;
}

.fluid-input :deep(.el-input__inner) {
  height: 100%;
  font-size: clamp(13px, 1vw, 16px);
  color: #ffffff;
}

.fluid-input :deep(.el-input__inner::placeholder) {
  color: rgba(255, 255, 255, 0.72);
}

.fluid-input :deep(.el-input__inner:-webkit-autofill),
.fluid-input :deep(.el-input__inner:-webkit-autofill:hover),
.fluid-input :deep(.el-input__inner:-webkit-autofill:focus) {
  -webkit-text-fill-color: #ffffff;
  caret-color: #ffffff;
  -webkit-box-shadow: 0 0 0 1000px rgba(255, 255, 255, 0.10) inset;
  box-shadow: 0 0 0 1000px rgba(255, 255, 255, 0.10) inset;
  transition: background-color 9999s ease-out 0s;
}

.fluid-input :deep(.el-input__prefix-inner),
.fluid-input :deep(.el-input__suffix-inner) {
  font-size: clamp(18px, 1.3vw, 22px);
  color: rgba(255, 255, 255, 0.82);
  transition: color 0.18s ease;
}

.fluid-input :deep(.el-input__wrapper.is-focus .el-input__prefix-inner) {
  color: #ffffff;
}

.fluid-input :deep(.el-input__suffix-inner .el-input__password) {
  color: rgba(255, 255, 255, 0.82);
}

.fluid-submit {
  width: 100%;
  height: clamp(44px, 3.2vw, 54px);
  margin-top: clamp(6px, 0.8vw, 12px);
  border-radius: clamp(8px, 0.75vw, 12px);
  font-size: clamp(14px, 1.05vw, 17px);
  font-weight: 600;
  letter-spacing: 0.08em;
  box-shadow: 0 8px 24px rgba(15, 58, 141, 0.25);
}
</style>
