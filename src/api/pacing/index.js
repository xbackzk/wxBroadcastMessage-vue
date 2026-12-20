import request from '@/utils/request'

export function listPacingProfiles() {
  return request({ url: '/v1/pacing-profiles', method: 'get' })
}

export function createPacingProfile(data) {
  return request({ url: '/v1/pacing-profiles', method: 'post', data })
}

export function updatePacingProfile(id, data) {
  return request({ url: `/v1/pacing-profiles/${id}`, method: 'put', data })
}

export function setDefaultPacingProfile(id) {
  return request({ url: `/v1/pacing-profiles/${id}/default`, method: 'post' })
}

export function deletePacingProfile(id) {
  return request({ url: `/v1/pacing-profiles/${id}`, method: 'delete' })
}
