import request from '@/utils/request'

export function listGroups(params) {
  return request({ url: '/v1/groups', method: 'get', params })
}

export function getGroupDetail(id) {
  return request({ url: `/v1/groups/${id}`, method: 'get' })
}

export function createGroup(data) {
  return request({ url: '/v1/groups', method: 'post', data })
}

export function updateGroup(id, data) {
  return request({ url: `/v1/groups/${id}`, method: 'put', data })
}

export function setGroupEnabled(id, enabled) {
  return request({ url: `/v1/groups/${id}/enabled`, method: 'put', data: { enabled } })
}

export function verifyGroup(id) {
  return request({ url: `/v1/groups/${id}/verify`, method: 'post' })
}

export function saveLinks(id, links) {
  return request({ url: `/v1/groups/${id}/links`, method: 'put', data: { links } })
}

export function saveContacts(id, institutionId, contacts) {
  return request({ url: `/v1/groups/${id}/institutions/${institutionId}/contacts`, method: 'put', data: { contacts } })
}

export function copyContacts(id, institutionId) {
  return request({ url: `/v1/groups/${id}/institutions/${institutionId}/contacts/copy-to-group`, method: 'post' })
}

export function deleteGroup(id) {
  return request({ url: `/v1/groups/${id}`, method: 'delete' })
}
