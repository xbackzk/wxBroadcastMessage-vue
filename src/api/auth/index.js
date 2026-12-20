import request from '@/utils/request'

export function login(data) {
  return request({ url: '/v1/auth/login', method: 'post', data })
}

export function me() {
  return request({ url: '/v1/auth/me', method: 'get' })
}

export function changePassword(data) {
  return request({ url: '/v1/auth/change-password', method: 'post', data })
}
