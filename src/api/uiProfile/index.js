import request from '@/utils/request'

export function listUiProfiles() {
  return request({ url: '/v1/ui-profiles', method: 'get' })
}

export function createUiProfile(data) {
  return request({ url: '/v1/ui-profiles', method: 'post', data })
}

export function updateUiProfile(id, data) {
  return request({ url: `/v1/ui-profiles/${id}`, method: 'put', data })
}

export function deleteUiProfile(id) {
  return request({ url: `/v1/ui-profiles/${id}`, method: 'delete' })
}
