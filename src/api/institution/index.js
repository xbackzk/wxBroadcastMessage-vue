import request from '@/utils/request'

export function listInstitutions(params) {
  return request({ url: '/v1/institutions', method: 'get', params })
}

export function allInstitutions() {
  return request({ url: '/v1/institutions/all', method: 'get' })
}

export function createInstitution(data) {
  return request({ url: '/v1/institutions', method: 'post', data })
}

export function updateInstitution(id, data) {
  return request({ url: `/v1/institutions/${id}`, method: 'put', data })
}

export function deleteInstitution(id) {
  return request({ url: `/v1/institutions/${id}`, method: 'delete' })
}
