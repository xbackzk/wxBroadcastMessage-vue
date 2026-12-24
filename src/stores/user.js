import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getToken, removeToken, setToken } from '@/utils/storage'
import { login as loginApi, me } from '@/api/auth'

export const useUserStore = defineStore('user', () => {
  const token = ref(getToken() || '')
  const userInfo = ref(null)

  const roles = computed(() => userInfo.value?.roles || (userInfo.value?.role ? [userInfo.value.role] : []))
  const permissions = computed(() => userInfo.value?.permissions || [])
  const isAdmin = computed(() => roles.value.includes('ADMIN') || permissions.value.includes('*'))
  const isReadOnly = computed(() => userInfo.value?.role === 'VIEWER')
  function hasPermission(permission) {
    return isAdmin.value || permissions.value.includes('*') || permissions.value.includes(permission)
  }

  function hasAnyPermission(...required) {
    return required.some((permission) => hasPermission(permission))
  }

  /** 登录成功后把令牌和用户信息都放到本地，刷新页面不用重新登 */
  async function login(form) {
    const result = await loginApi(form)
    token.value = result.token
    userInfo.value = result.user
    setToken(result.token)
    return result.user
  }

  async function fetchUser() {
    userInfo.value = await me()
    return userInfo.value
  }

  function logout() {
    token.value = ''
    userInfo.value = null
    removeToken()
  }

  return { token, userInfo, roles, permissions, isAdmin, isReadOnly, hasPermission, hasAnyPermission, login, fetchUser, logout }
})
