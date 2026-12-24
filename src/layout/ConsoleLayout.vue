<template>
  <el-container class="layout">
    <el-aside :width="asideWidth" class="aside" :class="{ collapsed }">
      <div class="brand" @click="router.push('/groups')">
        <img :src="wechatLogo" alt="微信" class="brand-logo" />
        <span v-if="!collapsed" class="brand-name">微信群发控制台</span>
      </div>

      <el-scrollbar class="menu-scroll">
        <el-menu
          :default-active="activePath"
          :collapse="collapsed"
          :collapse-transition="false"
          router
          unique-opened
          class="side-menu"
        >
          <el-sub-menu v-for="section in sections" :key="section.name" :index="section.name">
            <template #title>
              <el-icon><component :is="section.icon" /></el-icon>
              <span>{{ section.name }}</span>
            </template>
            <el-menu-item v-for="item in section.items" :key="item.path" :index="item.path">
              <span>{{ item.meta.title }}</span>
            </el-menu-item>
          </el-sub-menu>
        </el-menu>
      </el-scrollbar>
    </el-aside>

    <el-container class="main">
      <el-header class="header" height="var(--wxb-header-height)">
        <div class="header-left">
          <el-button class="collapse-btn" text circle @click="collapsed = !collapsed">
            <el-icon :size="18"><Fold v-if="!collapsed" /><Expand v-else /></el-icon>
          </el-button>
          <el-breadcrumb separator="/" class="breadcrumb">
            <el-breadcrumb-item>{{ route.meta.group }}</el-breadcrumb-item>
            <el-breadcrumb-item class="crumb-current">{{ route.meta.title }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <el-dropdown trigger="click" @command="onCommand">
          <span class="user-trigger">
            <el-avatar :size="30" :src="userAvatar" class="user-avatar" />
            <span class="user-name">{{ user?.display_name || user?.username }}</span>
            <StatusTag :map="ROLE" :code="user?.role" effect="plain" size="small" />
            <el-icon class="user-arrow"><ArrowDown /></el-icon>
          </span>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="password" icon="Key">修改密码</el-dropdown-item>
              <el-dropdown-item command="logout" icon="SwitchButton" divided>退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </el-header>

      <el-main class="content">
        <div class="content-inner">
          <router-view />
        </div>
      </el-main>
    </el-container>
  </el-container>

  <AppDialog
    v-model="pwdVisible"
    title="修改密码"
    size="sm"
    :confirm-loading="saving"
    @confirm="submitPassword"
    @closed="resetPwdForm"
  >
    <el-form ref="pwdFormRef" :model="pwdForm" :rules="pwdRules" label-width="auto">
      <el-form-item label="原密码" prop="oldPassword">
        <el-input v-model="pwdForm.oldPassword" type="password" show-password placeholder="请输入当前密码" />
      </el-form-item>
      <el-form-item label="新密码" prop="newPassword">
        <el-input v-model="pwdForm.newPassword" type="password" show-password placeholder="至少 8 位" />
      </el-form-item>
      <el-form-item label="确认密码" prop="confirm">
        <el-input v-model="pwdForm.confirm" type="password" show-password placeholder="再次输入新密码" />
      </el-form-item>
    </el-form>
  </AppDialog>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { changePassword } from '@/api/auth'
import { ROLE } from '@/constants/labels'
import wechatLogo from '@/assets/wechat-logo.svg'
import defaultAvatar from '@/assets/default-avatar.jpg'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const route = useRoute()
const router = useRouter()
const store = useUserStore()
const user = computed(() => store.userInfo)
const userAvatar = computed(() => user.value?.avatar || user.value?.avatar_url || user.value?.avatarUrl || defaultAvatar)
const collapsed = ref(false)
const asideWidth = computed(() => (collapsed.value ? 'var(--wxb-aside-collapsed)' : 'var(--wxb-aside-width)'))

const sections = computed(() =>
  [
    { name: '配置', icon: 'Setting', paths: ['/accounts', '/institutions', '/groups', '/templates', '/devices', '/ui-profiles', '/pacing'] },
    { name: '执行', icon: 'Promotion', paths: ['/batches', '/campaigns', '/ai-reply'] },
    { name: 'AI', icon: 'MagicStick', paths: ['/ai/knowledge', '/ai/chat', '/ai/sql-config'] },
    { name: '监看', icon: 'Monitor', paths: ['/live', '/mirror', '/alerts', '/audits'] },
    { name: '系统', icon: 'UserFilled', paths: ['/notify', '/users', '/system/roles', '/system/depts'] }
  ]
    .map((section) => ({
      ...section,
      items: router
        .getRoutes()
        .filter((r) => section.paths.includes(r.path) && !r.meta.hidden
          && (!r.meta.adminOnly || store.isAdmin)
          && (!r.meta.permission || store.hasPermission(r.meta.permission)))
    }))
    .filter((section) => section.items.length > 0)
)

const activePath = computed(() => menuOf(route.path))

/** 详情页要高亮它所属的菜单项，目前有群详情和活动详情 */
function menuOf(path) {
  const match = path.match(/^\/(groups|campaigns)\/[^/]+$/)
  return match ? `/${match[1]}` : path
}

let mediaQuery = null
function onViewportChange(e) {
  collapsed.value = e.matches
}

onMounted(() => {
  mediaQuery = window.matchMedia('(max-width: 960px)')
  collapsed.value = mediaQuery.matches
  mediaQuery.addEventListener('change', onViewportChange)
})

onBeforeUnmount(() => {
  mediaQuery?.removeEventListener('change', onViewportChange)
})

const pwdVisible = ref(false)
const saving = ref(false)
const pwdFormRef = ref()
const pwdForm = reactive({ oldPassword: '', newPassword: '', confirm: '' })
const pwdRules = {
  oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 8, message: '密码至少 8 位', trigger: 'blur' }
  ],
  confirm: [
    {
      validator: (rule, value, callback) => {
        if (value !== pwdForm.newPassword) callback(new Error('两次输入的新密码不一致'))
        else callback()
      },
      trigger: 'blur'
    }
  ]
}

function resetPwdForm() {
  Object.assign(pwdForm, { oldPassword: '', newPassword: '', confirm: '' })
  pwdFormRef.value?.clearValidate()
}

function onCommand(command) {
  if (command === 'logout') {
    store.logout()
    router.replace('/login')
  } else {
    pwdVisible.value = true
  }
}

async function submitPassword() {
  await pwdFormRef.value.validate()
  saving.value = true
  try {
    await changePassword({ old_password: pwdForm.oldPassword, new_password: pwdForm.newPassword })
    ElMessage.success('密码已修改')
    pwdVisible.value = false
    resetPwdForm()
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.layout {
  height: 100vh;
  background: var(--wxb-bg-page);
}

.aside {
  display: flex;
  flex-direction: column;
  background: #fafcff;
  border-right: 1px solid var(--wxb-border-light);
  transition: width 0.22s ease;
  z-index: 20;
  overflow: hidden;
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  height: var(--wxb-header-height);
  padding: 0 16px;
  border-bottom: 1px solid var(--wxb-border-light);
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  flex-shrink: 0;
  background: linear-gradient(180deg, #f8fbff 0%, #ffffff 100%);
}

.aside.collapsed .brand {
  justify-content: center;
  padding: 0;
}

.brand-logo {
  width: 32px;
  height: 32px;
  display: block;
  flex-shrink: 0;
}

.brand-name {
  font-size: var(--wxb-font-md);
  font-weight: 700;
  color: var(--wxb-text-primary);
  letter-spacing: 0.01em;
}

.menu-scroll {
  flex: 1;
  padding: 8px 0;
}

.side-menu {
  border-right: none;
  background: transparent;
  padding: 0 8px;
}

.side-menu.el-menu--collapse {
  padding: 0 4px;
}

.side-menu :deep(.el-sub-menu__title) {
  height: clamp(40px, 3.1vw, 46px);
  border-radius: 8px;
  margin-bottom: 2px;
  font-weight: 600;
  color: var(--wxb-text-regular);
}

.side-menu :deep(.el-sub-menu__title:hover) {
  background: var(--wxb-primary-softer);
  color: var(--wxb-primary);
}

.side-menu :deep(.el-menu-item) {
  height: clamp(38px, 2.9vw, 42px);
  border-radius: 8px;
  margin: 2px 0;
  color: var(--wxb-text-secondary);
  font-weight: 500;
  position: relative;
}

.side-menu :deep(.el-menu-item:hover) {
  background: var(--wxb-primary-softer);
  color: var(--wxb-primary);
}

.side-menu :deep(.el-menu-item.is-active) {
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
  font-weight: 600;
}

.side-menu :deep(.el-menu-item.is-active::before) {
  content: '';
  position: absolute;
  left: 0;
  top: 22%;
  bottom: 22%;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--wxb-primary);
}

.main {
  min-width: 0;
  background: #ffffff;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 clamp(14px, 1.5vw, 24px);
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--wxb-border-light);
  box-shadow: 0 1px 6px rgba(29, 99, 237, 0.03);
  z-index: 10;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.collapse-btn {
  color: var(--wxb-text-regular);
}

.collapse-btn:hover {
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
}

.breadcrumb :deep(.el-breadcrumb__inner) {
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-sm);
}

.crumb-current :deep(.el-breadcrumb__inner) {
  color: var(--wxb-text-primary);
  font-weight: 600;
}

.user-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px 4px 5px;
  border-radius: 999px;
  border: 1px solid var(--wxb-border-light);
  background: var(--wxb-bg-subtle);
  cursor: pointer;
  outline: none;
  transition: border-color 0.18s ease, background-color 0.18s ease;
}

.user-trigger:hover {
  border-color: var(--wxb-primary-border);
  background: var(--wxb-primary-soft);
}

.user-avatar {
  border: 1.5px solid var(--wxb-primary-border);
  background: #ffffff;
  flex-shrink: 0;
}

.user-name {
  font-size: var(--wxb-font-sm);
  font-weight: 500;
  color: var(--wxb-text-primary);
}

.user-arrow {
  color: var(--wxb-text-muted);
  font-size: 12px;
}

.content {
  padding: var(--wxb-page-pad);
  background: #ffffff;
  overflow: auto;
}

.content-inner {
  width: 100%;
  min-width: 0;
}

@media (max-width: 640px) {
  .user-name {
    display: none;
  }
}
</style>
