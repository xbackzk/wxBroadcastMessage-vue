import request from '@/utils/request'

export function getAiReplyRule(groupId) {
  return request({ url: `/v1/groups/${groupId}/ai-reply-rule`, method: 'get' })
}

export function saveAiReplyRule(groupId, data) {
  return request({ url: `/v1/groups/${groupId}/ai-reply-rule`, method: 'put', data })
}

export function verifyAiReplyRule(groupId) {
  return request({ url: `/v1/groups/${groupId}/ai-reply-rule/verify`, method: 'post' })
}

export function listAiReplyBindingUsers() {
  return request({ url: '/v1/ai-reply/binding-users', method: 'get' })
}

export function listAiReplyPrivateTargets() {
  return request({ url: '/v1/ai-reply/private-targets', method: 'get' })
}

export function saveAiReplyPrivateTarget(data) {
  return request({ url: '/v1/ai-reply/private-targets', method: 'post', data })
}

export function getAiReplyPrivateRule(targetId) {
  return request({ url: `/v1/ai-reply/private-targets/${targetId}/rule`, method: 'get' })
}

export function saveAiReplyPrivateRule(targetId, data) {
  return request({ url: `/v1/ai-reply/private-targets/${targetId}/rule`, method: 'put', data })
}

export function verifyAiReplyPrivateRule(targetId) {
  return request({ url: `/v1/ai-reply/private-targets/${targetId}/rule/verify`, method: 'post' })
}

export function listAiReplyJobs(params) {
  return request({ url: '/v1/ai-reply/jobs', method: 'get', params })
}

export function getAiReplyJob(id) {
  return request({ url: `/v1/ai-reply/jobs/${id}`, method: 'get' })
}

export function listAiReplyEvents(id) {
  return request({ url: `/v1/ai-reply/jobs/${id}/events`, method: 'get' })
}

export function approveAiReplyJob(id, data) {
  return request({ url: `/v1/ai-reply/jobs/${id}/approve`, method: 'post', data })
}

export function rejectAiReplyJob(id, data) {
  return request({ url: `/v1/ai-reply/jobs/${id}/reject`, method: 'post', data })
}

export function cancelAiReplyJob(id, data) {
  return request({ url: `/v1/ai-reply/jobs/${id}/cancel`, method: 'post', data })
}

export function retryAiReplyJob(id, data) {
  return request({ url: `/v1/ai-reply/jobs/${id}/retry`, method: 'post', data })
}

export function resolveAiReplyJob(id, data) {
  return request({ url: `/v1/ai-reply/jobs/${id}/manual-resolution`, method: 'post', data })
}
