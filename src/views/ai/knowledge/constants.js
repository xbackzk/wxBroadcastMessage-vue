export const DOCUMENT_EXTENSIONS = ['docx', 'pdf', 'pptx', 'txt', 'md']
export const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'bmp']
export const VIDEO_EXTENSIONS = ['mp4', 'mov', 'webm']
export const ALLOWED_EXTENSIONS = DOCUMENT_EXTENSIONS.concat(IMAGE_EXTENSIONS, VIDEO_EXTENSIONS)
export const MAX_FILE_SIZE_MB = 50
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024
export const MAX_IMAGE_SIZE_MB = 20
export const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024
export const MAX_VIDEO_SIZE_MB = 500
export const MAX_VIDEO_SIZE_BYTES = MAX_VIDEO_SIZE_MB * 1024 * 1024
export const MAX_BATCH_UPLOAD_COUNT = 20
export const UPLOAD_CONCURRENCY_LIMIT = 1

export const SCOPE_META = {
  PUBLIC: {
    value: 'PUBLIC',
    label: '全公司公开',
    shortLabel: '公开',
    icon: 'Unlock',
    tagType: 'success',
    desc: '所有同事的 AI 对话助手均可检索此资料；仅您本人与管理员可编辑或删除',
    badgeClass: 'scope-public'
  },
  PERSONAL: {
    value: 'PERSONAL',
    label: '仅自己可见',
    shortLabel: '个人私密',
    icon: 'Lock',
    tagType: 'warning',
    desc: '仅您本人的 AI 对话和资料列表可见（超级管理员可审计）',
    badgeClass: 'scope-personal'
  },
  DEPT: {
    value: 'DEPT',
    label: '指定部门可见',
    shortLabel: '部门共享',
    icon: 'OfficeBuilding',
    tagType: 'primary',
    desc: '仅勾选部门下的成员可通过 AI 检索此资料',
    badgeClass: 'scope-dept'
  },
  ADMIN_ONLY: {
    value: 'ADMIN_ONLY',
    label: '仅管理员可见',
    shortLabel: '仅管理员',
    icon: 'Key',
    tagType: 'danger',
    desc: '内部敏感制度或底价资料，仅管理员角色可见并检索',
    badgeClass: 'scope-admin'
  }
}

export const PARSE_STATUS_META = {
  PENDING: {
    value: 'PENDING',
    label: '排队中',
    tagType: 'info',
    badgeClass: 'status-pending',
    isProcessing: true
  },
  PARSING: {
    value: 'PARSING',
    label: '文本解析中',
    tagType: 'primary',
    badgeClass: 'status-processing',
    isProcessing: true
  },
  CHUNKING: {
    value: 'CHUNKING',
    label: '智能切分中',
    tagType: 'primary',
    badgeClass: 'status-processing',
    isProcessing: true
  },
  EMBEDDING: {
    value: 'EMBEDDING',
    label: '向量写入中',
    tagType: 'primary',
    badgeClass: 'status-processing',
    isProcessing: true
  },
  TRANSCODING: {
    value: 'TRANSCODING',
    label: '视频转码中',
    tagType: 'primary',
    badgeClass: 'status-processing',
    isProcessing: true
  },
  READY: {
    value: 'READY',
    label: '已就绪',
    tagType: 'success',
    badgeClass: 'status-ready',
    isProcessing: false
  },
  FAILED: {
    value: 'FAILED',
    label: '解析失败',
    tagType: 'danger',
    badgeClass: 'status-failed',
    isProcessing: false
  }
}

export const FILE_EXT_META = {
  docx: { label: 'DOCX', className: 'ext-word' },
  doc: { label: 'DOC', className: 'ext-word' },
  pdf: { label: 'PDF', className: 'ext-pdf' },
  pptx: { label: 'PPTX', className: 'ext-ppt' },
  ppt: { label: 'PPT', className: 'ext-ppt' },
  txt: { label: 'TXT', className: 'ext-text' },
  md: { label: 'MD', className: 'ext-md' },
  note: { label: '笔记', className: 'ext-note' },
  jpg: { label: 'JPG', className: 'ext-image' },
  jpeg: { label: 'JPEG', className: 'ext-image' },
  png: { label: 'PNG', className: 'ext-image' },
  gif: { label: 'GIF', className: 'ext-image' },
  bmp: { label: 'BMP', className: 'ext-image' },
  mp4: { label: 'MP4', className: 'ext-video' },
  mov: { label: 'MOV', className: 'ext-video' },
  webm: { label: 'WebM', className: 'ext-video' }
}

export function isImageExtension(ext) {
  return IMAGE_EXTENSIONS.includes((ext || '').toLowerCase())
}

export function isVideoExtension(ext) {
  return VIDEO_EXTENSIONS.includes((ext || '').toLowerCase())
}

export function isProcessingStatus(status) {
  const meta = PARSE_STATUS_META[status]
  return Boolean(meta && meta.isProcessing)
}

export function getScopeMeta(scopeType) {
  return SCOPE_META[scopeType] || SCOPE_META.PERSONAL
}

export function getFileExtMeta(ext) {
  const key = (ext || 'txt').toLowerCase()
  return FILE_EXT_META[key] || { label: key.toUpperCase(), className: 'ext-text' }
}

export function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const val = bytes / Math.pow(1024, idx)
  return `${idx === 0 ? val : val.toFixed(1)} ${units[idx]}`
}
