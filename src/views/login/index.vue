<template>
  <div class="login-page">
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
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { User, Lock } from '@/components/icons/muiIcons'
import wechatLogo from '@/assets/wechat-logo.svg'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const route = useRoute()
const store = useUserStore()
const formRef = ref()
const loading = ref(false)
const form = reactive({ username: '', password: '' })
const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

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
  min-height: 100vh;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(16px, 3vw, 48px);
  background: linear-gradient(160deg, #f3f7fd 0%, #ffffff 55%, #eef4fc 100%);
}

/* 单卡片居中布局，整体尺寸随视口平滑伸缩 */
.login-card {
  width: min(92vw, clamp(340px, 34vw, 540px));
  padding: clamp(28px, 3.2vw, 48px) clamp(24px, 3vw, 46px);
  border-radius: clamp(12px, 1.1vw, 18px);
  background: #ffffff;
  border: 1px solid var(--wxb-border-light);
  box-shadow: 0 12px 36px rgba(15, 58, 141, 0.08);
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
}

.brand h1 {
  margin: 0;
  font-size: clamp(20px, 1.65vw, 26px);
  font-weight: 700;
  color: var(--wxb-text-primary);
  letter-spacing: 0.02em;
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
  color: var(--wxb-text-regular);
  padding-bottom: clamp(5px, 0.5vw, 8px);
  line-height: 1.4;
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
  background: #f8fafd;
  box-shadow: 0 0 0 1px var(--wxb-border) inset;
  transition: all 0.2s ease;
}

.fluid-input :deep(.el-input__wrapper:hover) {
  background: #ffffff;
  box-shadow: 0 0 0 1px var(--wxb-primary-border) inset;
}

.fluid-input :deep(.el-input__wrapper.is-focus) {
  background: #ffffff;
  box-shadow: 0 0 0 1.5px var(--wxb-primary) inset, var(--wxb-shadow-focus) !important;
}

.fluid-input :deep(.el-input__inner) {
  height: 100%;
  font-size: clamp(13px, 1vw, 16px);
  color: var(--wxb-text-primary);
}

.fluid-input :deep(.el-input__prefix-inner),
.fluid-input :deep(.el-input__suffix-inner) {
  font-size: clamp(18px, 1.3vw, 22px);
  color: var(--wxb-text-secondary);
  transition: color 0.18s ease;
}

.fluid-input :deep(.el-input__wrapper.is-focus .el-input__prefix-inner) {
  color: var(--wxb-primary);
}

.fluid-submit {
  width: 100%;
  height: clamp(44px, 3.2vw, 54px);
  margin-top: clamp(6px, 0.8vw, 12px);
  border-radius: clamp(8px, 0.75vw, 12px);
  font-size: clamp(14px, 1.05vw, 17px);
  font-weight: 600;
  letter-spacing: 0.08em;
}
</style>
