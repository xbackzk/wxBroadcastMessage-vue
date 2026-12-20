import axios from 'axios'
import { ElMessage } from 'element-plus'
import { getToken, removeToken } from './storage'
import router from '@/router'

const service = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000
})

let expiring = false

/** 登录失效时清掉本地令牌回登录页；并发请求一起 401 时只处理一次，免得弹一串提示 */
function handleSessionExpired() {
  removeToken()
  if (expiring) return
  expiring = true
  setTimeout(() => {
    expiring = false
  }, 1500)
  if (router.currentRoute.value.path === '/login') return
  ElMessage.warning('登录状态已失效，请重新登录')
  router.replace({ path: '/login', query: { redirect: router.currentRoute.value.fullPath } })
}

/** 每个请求都带上登录令牌 */
function attachToken(config) {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
}

/** 后端统一返回 {code, msg, data}，这里只把 data 放出去；二进制响应（比如画面帧）不是这个格式，原样交给调用方按状态码处理 */
function unwrap(response) {
  if (response.config.responseType === 'blob') return response
  const res = response.data
  if (res.code === 200) return res.data
  if (res.code === 401) handleSessionExpired()
  else if (!response.config.silent) ElMessage.error(res.msg || '操作失败')
  return Promise.reject(new Error(res.msg || '操作失败'))
}

/** 网络层报错（超时、5xx）统一提示，标了 silent 的请求除外，由调用方自己处理 */
function notifyError(error) {
  if (!error.config?.silent) ElMessage.error(error.response?.data?.msg || '网络异常，请稍后重试')
  return Promise.reject(error)
}

service.interceptors.request.use(attachToken)
service.interceptors.response.use(unwrap, notifyError)

export default service
