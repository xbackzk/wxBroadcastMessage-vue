import request from '@/utils/request'

export function listCampaigns(params) {
  return request({ url: '/v1/campaigns', method: 'get', params })
}

export function getCampaign(id) {
  return request({ url: `/v1/campaigns/${id}`, method: 'get' })
}

export function campaignVisits(id, params) {
  return request({ url: `/v1/campaigns/${id}/visits`, method: 'get', params })
}

export function campaignDeliveries(id, params) {
  return request({ url: `/v1/campaigns/${id}/deliveries`, method: 'get', params })
}

export function campaignEvents(id, params) {
  return request({ url: `/v1/campaigns/${id}/events`, method: 'get', params })
}

export function pauseCampaign(id, reason) {
  return request({ url: `/v1/campaigns/${id}/pause`, method: 'post', data: { reason } })
}

export function resumeCampaign(id) {
  return request({ url: `/v1/campaigns/${id}/resume`, method: 'post' })
}

export function cancelCampaign(id, reason) {
  return request({ url: `/v1/campaigns/${id}/cancel`, method: 'post', data: { reason } })
}

/** 人工裁决一个发送对；fileId 仅用于指定发送结果不确定的附件。 */
export function resolveDelivery(id, action, note, fileId) {
  const data = { action, note }
  if (fileId !== undefined) data.file_id = fileId
  return request({ url: `/v1/deliveries/${id}/manual-resolution`, method: 'post', data })
}
