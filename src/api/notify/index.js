import request from '@/utils/request'

export function listRecipients() {
  return request({ url: '/v1/notify-recipients', method: 'get' })
}

export function createRecipient(data) {
  return request({ url: '/v1/notify-recipients', method: 'post', data })
}

export function updateRecipient(id, data) {
  return request({ url: `/v1/notify-recipients/${id}`, method: 'put', data })
}

export function deleteRecipient(id) {
  return request({ url: `/v1/notify-recipients/${id}`, method: 'delete' })
}
