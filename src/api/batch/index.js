import request from '@/utils/request'

export function listBatches(params) {
  return request({ url: '/v1/batches', method: 'get', params })
}

export function getBatch(id) {
  return request({ url: `/v1/batches/${id}`, method: 'get' })
}

export function createBatch(data) {
  return request({ url: '/v1/batches', method: 'post', data })
}

/** manifest 原文整段发过去。axios 发字符串时默认按表单编码，这里要声明成 JSON，后端那个接口只认 JSON */
export function importManifest(text) {
  return request({ url: '/v1/batches/manifest', method: 'post', data: text, headers: { 'Content-Type': 'application/json' } })
}

export function uploadBatchFile(batchId, institutionCode, file, seq) {
  const form = new FormData()
  form.append('institutionCode', institutionCode)
  if (seq) form.append('seq', String(seq))
  form.append('file', file)
  return request({ url: `/v1/batches/${batchId}/files`, method: 'post', data: form, timeout: 180000 })
}

export function uploadRegisteredFile(fileId, file) {
  const form = new FormData()
  form.append('file', file)
  return request({ url: `/v1/batches/files/${fileId}/content`, method: 'post', data: form, timeout: 180000 })
}

export function sealBatch(id) {
  return request({ url: `/v1/batches/${id}/seal`, method: 'post' })
}

/** 给批次定一个开始时间（"YYYY-MM-DD HH:mm:ss"），到点之前手机不会领这个批次的任务 */
export function scheduleBatch(id, startAt) {
  return request({ url: `/v1/batches/${id}/schedule`, method: 'post', data: { start_at: startAt } })
}

export function unscheduleBatch(id) {
  return request({ url: `/v1/batches/${id}/schedule`, method: 'delete' })
}

/** 让手机那边的代理把这个文件重新推一遍并核对，返回命令 id 用来轮询 */
export function retryDeviceFile(id) {
  return request({ url: `/v1/device-files/${id}/retry`, method: 'post' })
}
