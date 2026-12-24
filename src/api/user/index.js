import request from '@/utils/request'

export function listUsers(params) {
  return request({ url: '/v1/users', method: 'get', params })
}

export function listAiChatUsers() {
  return request({ url: '/v1/users/aichat-users', method: 'get' })
}

export function createUser(data) {
  return request({ url: '/v1/users', method: 'post', data })
}

export function updateUser(id, data) {
  return request({ url: `/v1/users/${id}`, method: 'put', data })
}

export function resetPassword(id, newPassword) {
  return request({ url: `/v1/users/${id}/reset-password`, method: 'post', data: { new_password: newPassword } })
}
