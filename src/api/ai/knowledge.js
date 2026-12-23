import request from '@/utils/aiRequest'

/**
 * AI 知识库管理接口（文档上传、三维权限、解析切片与向量化、安装媒体）
 */

export function getKbSummary() {
  return request({
    url: '/ai/kb/documents/summary',
    method: 'get'
  })
}

export function listKbDocuments(params) {
  return request({
    url: '/ai/kb/documents',
    method: 'get',
    params
  })
}

export function getKbDocumentStatusBatch(docIds) {
  return request({
    url: '/ai/kb/documents/status-batch',
    method: 'post',
    data: { docIds },
    silent: true
  })
}

export function uploadKbDocument(formData, onUploadProgress) {
  return request({
    url: '/ai/kb/documents/upload',
    method: 'post',
    data: formData,
    timeout: 120000,
    onUploadProgress
  })
}

export function uploadKbMediaImage(file, options, onUploadProgress) {
  const formData = new FormData()
  formData.append('file', file)
  const fields = [
    'title',
    'categoryId',
    'scopeType',
    'vehicleBrand',
    'vehicleModel',
    'vehicleYear',
    'productModel',
    'installPosition',
    'description',
    'tags',
    'stepNo'
  ]
  fields.forEach((field) => {
    const value = options[field]
    if (value !== undefined && value !== null && value !== '') {
      formData.append(field, value)
    }
  })
  if (options.scopeType === 'DEPT' && options.deptIds && options.deptIds.length > 0) {
    formData.append('deptIds', options.deptIds.join(','))
  }
  return request({
    url: '/ai/kb/media/images/upload',
    method: 'post',
    data: formData,
    timeout: 120000,
    onUploadProgress
  })
}

export function updateKbMedia(docId, data) {
  return request({
    url: `/ai/kb/media/${docId}`,
    method: 'patch',
    data
  })
}

export function getKbMediaContent(docId, thumbnail) {
  return request({
    url: `/ai/kb/media/${docId}/content`,
    method: 'get',
    params: { variant: thumbnail ? 'thumbnail' : 'original' },
    responseType: 'blob',
    timeout: 120000,
    silent: true
  })
}

export function getKbMediaAccess(docId, variant) {
  return request({
    url: `/ai/kb/media/${docId}/access`,
    method: 'get',
    params: { variant: variant || 'original' }
  })
}

export function retryKbMedia(docId) {
  return request({
    url: `/ai/kb/media/${docId}/retry`,
    method: 'post'
  })
}

export function initKbChunkUpload(data) {
  return request({
    url: '/ai/kb/documents/upload/init',
    method: 'post',
    data,
    timeout: 30000
  })
}

export function uploadKbChunk(uploadId, chunkNumber, data, onUploadProgress) {
  return request({
    url: `/ai/kb/documents/upload/sessions/${uploadId}/chunks/${chunkNumber}`,
    method: 'post',
    data,
    headers: {
      'Content-Type': 'application/octet-stream'
    },
    transformRequest: [(value) => value],
    timeout: 120000,
    onUploadProgress
  })
}

export function completeKbChunkUpload(uploadId) {
  return request({
    url: `/ai/kb/documents/upload/sessions/${uploadId}/complete`,
    method: 'post',
    timeout: 120000
  })
}

export function createKbTextNote(data) {
  return request({
    url: '/ai/kb/documents/text',
    method: 'post',
    data
  })
}

export function updateKbDocumentScope(docId, data) {
  return request({
    url: `/ai/kb/documents/${docId}/scope`,
    method: 'put',
    data
  })
}

export function retryKbDocument(docId) {
  return request({
    url: `/ai/kb/documents/${docId}/retry`,
    method: 'post'
  })
}

export function deleteKbDocument(docId) {
  return request({
    url: `/ai/kb/documents/${docId}`,
    method: 'delete'
  })
}

export function listKbChunks(docId, params) {
  return request({
    url: `/ai/kb/documents/${docId}/chunks`,
    method: 'get',
    params
  })
}

export function updateKbChunk(chunkId, data) {
  return request({
    url: `/ai/kb/chunks/${chunkId}`,
    method: 'patch',
    data
  })
}
