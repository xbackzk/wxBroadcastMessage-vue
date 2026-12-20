import request from '@/utils/request'

export function listTemplates() {
  return request({ url: '/v1/templates', method: 'get' })
}

export function createTemplate(data) {
  return request({ url: '/v1/templates', method: 'post', data })
}

export function updateTemplate(id, data) {
  return request({ url: `/v1/templates/${id}`, method: 'put', data })
}

export function setDefaultTemplate(id) {
  return request({ url: `/v1/templates/${id}/default`, method: 'post' })
}

export function deleteTemplate(id) {
  return request({ url: `/v1/templates/${id}`, method: 'delete' })
}
