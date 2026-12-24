import axios from 'axios'
import { ElMessage } from 'element-plus'
import { getToken } from './storage'

const DEFAULT_AI_API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

/**
 * 获取 AI 模块（知识库管理、AI对话、AI白名单配置）的接口基础路径
 * 统一走 wxb 的 Shiro 过滤链与权限代理，不再由浏览器直连 AiChat
 */
export function getAiApiBaseUrl() {
  const raw = import.meta.env.VITE_AI_API_BASE_URL || DEFAULT_AI_API_BASE_URL
  return raw.endsWith('/') ? raw.slice(0, -1) : raw
}

/** 将后端返回的相对资源路径补全为可访问地址 */
export function resolveAiAssetUrl(url) {
  if (!url) return ''
  return url.charAt(0) === '/' ? getAiApiBaseUrl() + url : url
}

/**
 * 专用 AI 模块请求客户端
 * 兼容 AiChat 的 AjaxResult ({ code, msg, data })、TableDataInfo ({ code, msg, rows, total }) 与 Blob 响应
 */
const aiService = axios.create({
  baseURL: getAiApiBaseUrl(),
  timeout: 30000
})

aiService.interceptors.request.use((config) => {
  const token = getToken()
  if (token && config.headers?.isToken !== false) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

aiService.interceptors.response.use(
  (response) => {
    if (response.config.responseType === 'blob') {
      return response.data
    }
    const res = response.data
    const rawCode = res?.code
    const code = typeof rawCode === 'string' && !Number.isNaN(Number(rawCode)) ? Number(rawCode) : (rawCode ?? 200)
    if (code === 200) {
      return res
    }
    const msg = res?.msg || '操作失败'
    if (code === 401) {
      if (!response.config.silent) {
        ElMessage.warning(msg || 'AI 服务鉴权未通过或登录状态已失效')
      }
      return Promise.reject(new Error(msg))
    }
    if (code === 403) {
      if (!response.config.silent) {
        ElMessage.warning(msg || '当前账号没有该操作权限')
      }
      return Promise.reject(new Error(msg))
    }
    if (!response.config.silent) {
      ElMessage.error(msg)
    }
    return Promise.reject(new Error(msg))
  },
  (error) => {
    if (!error.config?.silent) {
      const msg = error.response?.data?.msg || error.message || '网络异常，请稍后重试'
      ElMessage.error(msg)
    }
    return Promise.reject(error)
  }
)

export default aiService
