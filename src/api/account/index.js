import request from '@/utils/request'

export function listAccounts(params) {
  return request({ url: '/v1/accounts', method: 'get', params })
}

export function allAccounts() {
  return request({ url: '/v1/accounts/all', method: 'get', silent: true })
}

export function createAccount(data) {
  return request({ url: '/v1/accounts', method: 'post', data })
}

export function updateAccount(id, data) {
  return request({ url: `/v1/accounts/${id}`, method: 'put', data })
}

export function changeRiskState(id, data) {
  return request({ url: `/v1/accounts/${id}/risk-state`, method: 'post', data })
}

export function deleteAccount(id) {
  return request({ url: `/v1/accounts/${id}`, method: 'delete' })
}
