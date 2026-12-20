import request from '@/utils/request'

export function listAlerts(params) {
  return request({ url: '/v1/alerts', method: 'get', params })
}

export function listAudits(params) {
  return request({ url: '/v1/audits', method: 'get', params })
}
