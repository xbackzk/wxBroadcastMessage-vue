import { createRouter, createWebHistory } from 'vue-router'
import { getToken } from '@/utils/storage'
import { useUserStore } from '@/stores/user'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: '登录', public: true }
  },
  {
    path: '/',
    component: () => import('@/layout/ConsoleLayout.vue'),
    redirect: '/groups',
    children: [
      { path: 'accounts', name: 'accounts', component: () => import('@/views/accounts/index.vue'), meta: { title: '账号', group: '配置' } },
      { path: 'institutions', name: 'institutions', component: () => import('@/views/institutions/index.vue'), meta: { title: '机构', group: '配置' } },
      { path: 'groups', name: 'groups', component: () => import('@/views/groups/index.vue'), meta: { title: '群台账', group: '配置', permission: 'group:view' } },
      { path: 'groups/:id', name: 'group-detail', component: () => import('@/views/groups/detail.vue'), meta: { title: '群详情', group: '配置', hidden: true } },
      { path: 'templates', name: 'templates', component: () => import('@/views/templates/index.vue'), meta: { title: '文字模板', group: '配置' } },
      { path: 'devices', name: 'devices', component: () => import('@/views/devices/index.vue'), meta: { title: '设备', group: '配置' } },
      { path: 'ui-profiles', name: 'ui-profiles', component: () => import('@/views/uiProfiles/index.vue'), meta: { title: '界面适配档', group: '配置' } },
      { path: 'pacing', name: 'pacing', component: () => import('@/views/pacing/index.vue'), meta: { title: '节奏', group: '配置' } },
      { path: 'batches', name: 'batches', component: () => import('@/views/batches/index.vue'), meta: { title: '批次与文件', group: '执行' } },
      { path: 'campaigns', name: 'campaigns', component: () => import('@/views/campaigns/index.vue'), meta: { title: '活动与任务', group: '执行', permission: 'campaign:view' } },
      { path: 'campaigns/:id', name: 'campaign-detail', component: () => import('@/views/campaigns/detail.vue'), meta: { title: '活动详情', group: '执行', hidden: true } },
      { path: 'ai-reply', name: 'ai-reply', component: () => import('@/views/aiReply/index.vue'), meta: { title: 'AI 回复', group: '执行', permission: 'ai:reply:view' } },
      { path: 'ai/knowledge', name: 'ai-knowledge', component: () => import('@/views/ai/knowledge/index.vue'), meta: { title: '知识库管理', group: 'AI', permission: 'ai:knowledge:view' } },
      { path: 'ai/chat', name: 'ai-chat', component: () => import('@/views/ai/chat/index.vue'), meta: { title: 'AI对话', group: 'AI', permission: 'ai:chat' } },
      { path: 'ai/sql-config', name: 'ai-sql-config', component: () => import('@/views/ai/sqlConfig/index.vue'), meta: { title: 'AI白名单配置', group: 'AI', permission: 'ai:whitelist:view' } },
      { path: 'live', name: 'live', component: () => import('@/views/live/index.vue'), meta: { title: '实时监看', group: '监看' } },
      { path: 'mirror', name: 'mirror', component: () => import('@/views/mirror/index.vue'), meta: { title: '微信实时镜像', group: '监看' } },
      { path: 'alerts', name: 'alerts', component: () => import('@/views/alerts/index.vue'), meta: { title: '告警', group: '监看' } },
      { path: 'audits', name: 'audits', component: () => import('@/views/audits/index.vue'), meta: { title: '操作日志', group: '监看' } },
      { path: 'notify', name: 'notify', component: () => import('@/views/notify/index.vue'), meta: { title: '通知收件人', group: '系统' } },
      { path: 'users', name: 'users', component: () => import('@/views/users/index.vue'), meta: { title: '控制台用户', group: '系统', permission: 'system:user:view' } },
      { path: 'system/roles', name: 'system-roles', component: () => import('@/views/system/roles.vue'), meta: { title: '角色权限', group: '系统', permission: 'system:role:view' } },
      { path: 'system/depts', name: 'system-depts', component: () => import('@/views/system/depts.vue'), meta: { title: '部门管理', group: '系统', permission: 'system:dept:view' } }
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/groups' }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

router.beforeEach(resolveRoute)

/** 没登录的去登录页；已登录但还没拉过用户信息的顺手拉一次，后面菜单和只读判断都靠它 */
async function resolveRoute(to) {
  document.title = to.meta.title ? `${to.meta.title} - 微信群发控制台` : '微信群发控制台'
  if (to.meta.public) return true
  if (!getToken()) return { path: '/login', query: { redirect: to.fullPath } }
  const store = useUserStore()
  if (!store.userInfo) {
    try {
      await store.fetchUser()
    } catch {
      return { path: '/login', query: { redirect: to.fullPath } }
    }
  }
  if (to.meta.adminOnly && !store.isAdmin) return { path: '/groups' }
  if (to.meta.permission && !store.hasPermission(to.meta.permission)) {
    const candidates = ['/groups', '/ai/chat', '/ai/knowledge', '/campaigns']
    const fallback = candidates.find((path) => path !== to.path && router.resolve(path).meta.permission
      && store.hasPermission(router.resolve(path).meta.permission))
    return fallback ? { path: fallback } : { path: '/login' }
  }
  return true
}

export default router
