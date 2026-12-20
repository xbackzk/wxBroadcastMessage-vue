import request from '@/utils/request'

export function listDevices(params) {
  return request({ url: '/v1/devices', method: 'get', params })
}

export function createDevice(data) {
  return request({ url: '/v1/devices', method: 'post', data })
}

export function updateDevice(id, data) {
  return request({ url: `/v1/devices/${id}`, method: 'put', data })
}

export function deleteDevice(id) {
  return request({ url: `/v1/devices/${id}`, method: 'delete' })
}

export function agentToken(id) {
  return request({ url: `/v1/devices/${id}/agent-token`, method: 'get' })
}

export function probeDevice(id) {
  return request({ url: `/v1/devices/${id}/probe`, method: 'post' })
}

export function mirrorCommand(id, data) {
  return request({ url: `/v1/devices/${id}/mirror/commands`, method: 'post', data })
}

export function mirrorLatest(id) {
  return request({ url: `/v1/devices/${id}/mirror/latest`, method: 'get', silent: true })
}

export function mirrorSessionListLatest(id) {
  return request({ url: `/v1/devices/${id}/mirror/session-list/latest`, method: 'get', silent: true })
}

/** 没有WebSocket时的兜底：拿回最近缓存的进度和读屏事件 */
export function liveEvents(id) {
  return request({ url: `/v1/devices/${id}/live/events`, method: 'get', silent: true })
}

/** 最新一帧画面，带了登录令牌才能取，回来的是 JPEG 二进制 */
export function frameLatest(id) {
  return request({ url: `/v1/devices/${id}/frame/latest`, method: 'get', responseType: 'blob', silent: true })
}
