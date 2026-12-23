import { completeKbChunkUpload, initKbChunkUpload, uploadKbChunk } from '@/api/ai/knowledge'

const MAX_CHUNK_RETRIES = 3

export async function uploadFileWithResume(file, options) {
  const reportProgress = (progress) => {
    options?.onProgress?.(progress)
  }
  const reportStage = (text) => {
    options?.onStage?.(text)
  }

  reportStage('正在准备分片上传...')
  reportProgress(0)
  const isVideo = options.mediaType === 'VIDEO'
  let fileHash = ''
  if (!isVideo) {
    reportStage('正在计算文件指纹...')
    fileHash = await sha256File(file)
  }
  const initResponse = await initKbChunkUpload({
    fileName: file.name,
    fileSize: file.size,
    fileHash,
    lastModified: file.lastModified || 0,
    mediaType: options.mediaType || 'FILE',
    title: options.title,
    categoryId: options.categoryId,
    scopeType: options.scopeType,
    deptIds: options.scopeType === 'DEPT' ? options.deptIds : [],
    vehicleBrand: options.vehicleBrand || '',
    vehicleModel: options.vehicleModel || '',
    vehicleYear: options.vehicleYear || '',
    productModel: options.productModel || '',
    installPosition: options.installPosition || '',
    description: options.description || '',
    tags: options.tags || '',
    stepNo: options.stepNo || 0
  })
  const session = initResponse?.data
  if (!session || !session.uploadId) {
    throw new Error('分片上传初始化失败')
  }
  if (session.completed) {
    reportProgress(100)
    return { document: session.document, resumed: true, alreadyCompleted: true }
  }

  const chunkSize = Number(session.chunkSize)
  const totalChunks = Number(session.totalChunks)
  const uploadedChunks = new Set((session.uploadedChunks || []).map(Number))
  const resumed = uploadedChunks.size > 0
  let uploadedBytes = Number(session.uploadedBytes) || 0
  reportStage(resumed ? `已恢复上传，跳过 ${uploadedChunks.size} 个分片` : '正在上传分片...')
  reportProgress(toProgress(uploadedBytes, file.size))

  for (let chunkNumber = 0; chunkNumber < totalChunks; chunkNumber++) {
    if (uploadedChunks.has(chunkNumber)) {
      continue
    }
    const start = chunkNumber * chunkSize
    const end = Math.min(start + chunkSize, file.size)
    const chunk = file.slice(start, end)
    await uploadChunkWithRetry(session.uploadId, chunkNumber, chunk, (progressEvent) => {
      const loaded = progressEvent && Number(progressEvent.loaded) ? Number(progressEvent.loaded) : 0
      reportProgress(toProgress(uploadedBytes + loaded, file.size))
    })
    uploadedChunks.add(chunkNumber)
    uploadedBytes += end - start
    reportProgress(toProgress(uploadedBytes, file.size))
  }

  reportStage('正在校验并合并分片...')
  const completeResponse = await completeKbChunkUpload(session.uploadId)
  reportProgress(100)
  return {
    document: completeResponse?.data,
    resumed,
    alreadyCompleted: false
  }
}

async function uploadChunkWithRetry(uploadId, chunkNumber, chunk, onUploadProgress) {
  for (let attempt = 1; attempt <= MAX_CHUNK_RETRIES; attempt++) {
    try {
      return await uploadKbChunk(uploadId, chunkNumber, chunk, onUploadProgress)
    } catch (error) {
      if (attempt === MAX_CHUNK_RETRIES) {
        throw error
      }
      await delay(400 * attempt)
    }
  }
}

export async function sha256File(file) {
  if (typeof window === 'undefined' || !window.crypto || !window.crypto.subtle) {
    throw new Error('当前浏览器不支持文件指纹计算，请使用最新版 Chrome 或 Edge')
  }
  const content = await file.arrayBuffer()
  const hash = await window.crypto.subtle.digest('SHA-256', content)
  return Array.from(new Uint8Array(hash))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')
}

function toProgress(uploadedBytes, fileSize) {
  if (!fileSize) return 0
  return Math.min(99, Math.round((uploadedBytes * 100) / fileSize))
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
