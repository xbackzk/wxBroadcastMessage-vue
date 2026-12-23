<template>
  <AppDialog
    :model-value="modelValue"
    :title="activeTab === 'FILE' ? '上传公司资料' : '录入文本资料'"
    size="lg"
    :confirm-text="submitButtonText"
    :confirm-loading="submitting"
    :confirm-disabled="!canSubmit"
    @update:model-value="handleVisibleChange"
    @confirm="handleSubmit"
  >
    <div class="mode-tabs-wrap">
      <div class="mode-segmented" role="tablist">
        <button
          type="button"
          role="tab"
          :disabled="submitting"
          class="mode-tab-btn"
          :class="{ 'is-active': activeTab === 'FILE' }"
          @click="activeTab = 'FILE'"
        >
          <el-icon><Upload /></el-icon>
          <span>上传文件</span>
        </button>
        <button
          type="button"
          role="tab"
          :disabled="submitting"
          class="mode-tab-btn"
          :class="{ 'is-active': activeTab === 'TEXT' }"
          @click="activeTab = 'TEXT'"
        >
          <el-icon><EditPen /></el-icon>
          <span>在线录入文本</span>
        </button>
      </div>
    </div>

    <div class="dialog-body-content">
      <div v-if="activeTab === 'FILE'" class="upload-section">
        <div
          class="dropzone"
          :class="{ 'is-dragging': isDragging, 'is-disabled': submitting }"
          @click="triggerFilePicker"
          @dragover.prevent="handleDragOver"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="handleDrop"
        >
          <input
            ref="fileInputRef"
            type="file"
            multiple
            accept=".docx,.pdf,.pptx,.txt,.md,.jpg,.jpeg,.png,.gif,.bmp,.mp4,.mov,.webm"
            style="display: none"
            @change="handleFileInputChange"
          />
          <input
            ref="folderInputRef"
            type="file"
            webkitdirectory
            directory
            multiple
            style="display: none"
            @change="handleFolderInputChange"
          />
          <el-icon :size="32" class="dropzone-icon"><Upload /></el-icon>
          <div class="dropzone-title">
            将文件拖到此处，或 <span class="link-text">选择文件</span>
            <span class="action-separator">/</span>
            <span class="link-text" @click.stop="triggerFolderPicker">选择文件夹</span>
          </div>
          <div class="dropzone-hint">
            支持文档、图片与 MP4、MOV、WebM 视频 · 文档 50MB，图片 20MB，视频 500MB
          </div>
          <div class="dropzone-hint">
            可直接多选或选择整个文件夹；文档与视频自动分片，视频上传后异步转码
          </div>
        </div>

        <div v-if="fileQueue.length > 0" class="file-queue-wrap">
          <div class="queue-header">
            <span>已选 {{ fileQueue.length }} 份资料</span>
            <el-button v-if="!submitting" link type="primary" size="small" @click="clearFileQueue">清空</el-button>
          </div>
          <div class="file-queue-list">
            <div
              v-for="item in fileQueue"
              :key="item.uid"
              class="file-card"
              :class="'is-' + item.status"
              :title="item.relativePath || item.fileName"
            >
              <span class="ext-badge" :class="getExtClass(item.ext)">
                {{ item.ext.toUpperCase() }}
              </span>
              <div class="file-card-main">
                <div class="file-title-row">
                  <el-input
                    v-model.trim="item.title"
                    size="small"
                    maxlength="150"
                    :disabled="submitting || item.status === 'success'"
                    placeholder="资料标题"
                    class="title-inline-input"
                  />
                  <span class="file-size-label mono">{{ formatSize(item.size) }}</span>
                </div>
                <div v-if="item.status === 'uploading'" class="upload-progress-block">
                  <el-progress :percentage="item.progress" :stroke-width="4" :show-text="false" class="mini-progress" />
                  <div v-if="item.stageText" class="upload-stage-text">{{ item.stageText }}</div>
                </div>
                <div v-else-if="item.status === 'success' || item.status === 'error'" class="file-status-line">
                  <span v-if="item.status === 'success'" class="status-text success">
                    {{ item.isImage ? '已上传，可立即检索' : item.isVideo ? '已上传，等待转码' : '已提交解析' }}
                  </span>
                  <span v-else class="status-text error">{{ item.errorMsg || '上传失败' }}</span>
                </div>
              </div>
              <el-button
                v-if="!submitting && item.status !== 'success'"
                link
                class="remove-btn"
                @click="removeFileItem(item.uid)"
              >
                <el-icon><Close /></el-icon>
              </el-button>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="text-note-section">
        <el-form ref="textFormRef" :model="textForm" :rules="textRules" label-position="top">
          <el-form-item label="资料标题" prop="title">
            <el-input
              v-model.trim="textForm.title"
              :disabled="submitting"
              maxlength="150"
              placeholder="例如：12月发货截单时间说明"
            />
          </el-form-item>
          <el-form-item prop="content">
            <template #label>
              <div class="textarea-label-row">
                <span>正文内容</span>
                <span class="char-counter">{{ textForm.content.length }} 字</span>
              </div>
            </template>
            <el-input
              v-model="textForm.content"
              :disabled="submitting"
              type="textarea"
              :rows="7"
              maxlength="30000"
              placeholder="请输入规则说明、产品FAQ或备忘内容..."
            />
          </el-form-item>
        </el-form>
      </div>

      <div v-if="activeTab === 'FILE' && hasMedia" class="image-metadata-config">
        <el-button link type="primary" :disabled="submitting" @click="showMediaMetadata = !showMediaMetadata">
          <el-icon style="margin-right: 4px">
            <ArrowDown v-if="showMediaMetadata" />
            <ArrowRight v-else />
          </el-icon>
          补充车型与安装信息（可选）
        </el-button>
        <template v-if="showMediaMetadata">
          <div class="metadata-tip">本次图片和视频共用以下信息，也可以保持空白，上传后在列表中逐个编辑。</div>
          <MediaMetadataFields v-model="mediaMetadata" :disabled="submitting" />
        </template>
      </div>

      <div class="meta-config-box">
        <div class="config-row">
          <span class="config-label">
            所属分类 <span v-if="categories.length > 0" class="required-star">*</span>
          </span>
          <el-select
            v-if="categories.length > 0"
            v-model="categoryId"
            :disabled="submitting"
            placeholder="请选择分类"
            class="wxb-field-md"
          >
            <el-option v-for="cat in categories" :key="cat.id" :label="cat.name" :value="cat.id" />
          </el-select>
          <span v-else class="muted fallback-cat-hint">暂无分类字典，默认归入未分类</span>
        </div>

        <div class="config-row is-column">
          <span class="config-label">可见权限 <span class="required-star">*</span></span>
          <ScopeSelector
            v-model:scope-type="scopeType"
            v-model:dept-ids="deptIds"
            :dept-options="deptOptions"
            :is-admin="isAdmin"
            :disabled="submitting"
          />
        </div>
      </div>
    </div>
  </AppDialog>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import AppDialog from '@/components/common/AppDialog.vue'
import ScopeSelector from './ScopeSelector.vue'
import MediaMetadataFields from './MediaMetadataFields.vue'
import {
  ALLOWED_EXTENSIONS,
  MAX_BATCH_UPLOAD_COUNT,
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGE_SIZE_MB,
  MAX_VIDEO_SIZE_BYTES,
  MAX_VIDEO_SIZE_MB,
  UPLOAD_CONCURRENCY_LIMIT,
  formatFileSize,
  getFileExtMeta,
  isImageExtension,
  isVideoExtension
} from '../constants'
import { createKbTextNote, uploadKbMediaImage } from '@/api/ai/knowledge'
import { uploadFileWithResume } from '../resumableUpload'

function emptyMediaMetadata() {
  return {
    vehicleBrand: '',
    vehicleModel: '',
    vehicleYear: '',
    productModel: '',
    installPosition: '',
    description: '',
    tags: '',
    stepNo: 0
  }
}

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  initialTab: { type: String, default: 'FILE' },
  categories: { type: Array, default: () => [] },
  defaultCategoryId: { type: Number, default: null },
  deptOptions: { type: Array, default: () => [] },
  isAdmin: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue', 'uploaded'])

const fileInputRef = ref()
const folderInputRef = ref()
const textFormRef = ref()

const activeTab = ref('FILE')
const isDragging = ref(false)
const submitting = ref(false)
const fileQueue = ref([])
const categoryId = ref(null)
const scopeType = ref('PUBLIC')
const deptIds = ref([])
const mediaMetadata = ref(emptyMediaMetadata())
const showMediaMetadata = ref(false)
const textForm = reactive({ title: '', content: '' })

const textRules = {
  title: [
    { required: true, message: '请输入资料标题', trigger: 'blur' },
    { min: 2, max: 150, message: '标题长度在 2 到 150 个字符之间', trigger: 'blur' }
  ],
  content: [
    { required: true, message: '请输入正文内容', trigger: 'blur' },
    { min: 10, message: '正文内容至少输入 10 个字', trigger: 'blur' }
  ]
}

const pendingFiles = computed(() => fileQueue.value.filter((item) => item.status !== 'success'))
const hasMedia = computed(() => fileQueue.value.some((item) => item.isImage || item.isVideo))

const canSubmit = computed(() => {
  if (submitting.value) return false
  if (props.categories.length > 0 && !categoryId.value) return false
  if (scopeType.value === 'DEPT' && (!deptIds.value || deptIds.value.length === 0)) return false
  if (activeTab.value === 'FILE') {
    return pendingFiles.value.length > 0
  }
  return Boolean(textForm.title && textForm.content && textForm.content.trim().length >= 10)
})

const submitButtonText = computed(() => {
  if (submitting.value) {
    return activeTab.value === 'FILE' ? (hasMedia.value ? '正在上传...' : '正在分片上传...') : '正在提交...'
  }
  if (activeTab.value === 'FILE') {
    const count = pendingFiles.value.length
    return count > 0 ? `确认上传 (${count})` : '确认上传'
  }
  return '确认提交'
})

watch(
  () => props.modelValue,
  (val) => {
    if (val) initDialogState()
  }
)

function initDialogState() {
  activeTab.value = props.initialTab === 'TEXT' ? 'TEXT' : 'FILE'
  isDragging.value = false
  submitting.value = false
  fileQueue.value = []
  mediaMetadata.value = emptyMediaMetadata()
  showMediaMetadata.value = false
  textForm.title = ''
  textForm.content = ''
  scopeType.value = 'PUBLIC'
  deptIds.value = []
  if (props.defaultCategoryId) {
    categoryId.value = props.defaultCategoryId
  } else if (props.categories.length > 0) {
    categoryId.value = props.categories[0].id
  } else {
    categoryId.value = 0
  }
  nextTick(() => {
    textFormRef.value?.clearValidate()
  })
}

function handleVisibleChange(val) {
  if (!val && submitting.value) {
    ElMessage.warning('正在提交资料，请稍候')
    return
  }
  emit('update:modelValue', val)
}

function getExtClass(ext) {
  return getFileExtMeta(ext).className
}

function formatSize(bytes) {
  return formatFileSize(bytes)
}

function triggerFilePicker() {
  if (submitting.value || !fileInputRef.value) return
  fileInputRef.value.click()
}

function triggerFolderPicker() {
  if (submitting.value || !folderInputRef.value) return
  folderInputRef.value.click()
}

function handleDragOver() {
  if (!submitting.value) isDragging.value = true
}

function handleDrop(e) {
  isDragging.value = false
  if (submitting.value) return
  const files = e.dataTransfer?.files
  if (files && files.length > 0) appendFiles(Array.from(files))
}

function handleFileInputChange(e) {
  const files = e.target?.files
  if (files && files.length > 0) appendFiles(Array.from(files))
  if (fileInputRef.value) fileInputRef.value.value = ''
}

function handleFolderInputChange(e) {
  const files = e.target?.files
  if (files && files.length > 0) appendFiles(Array.from(files), true)
  if (folderInputRef.value) folderInputRef.value.value = ''
}

function appendFiles(rawFiles, fromFolder = false) {
  const warnings = []
  const sourceFiles = fromFolder
    ? rawFiles.slice().sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, 'zh-CN'))
    : rawFiles
  for (let i = 0; i < sourceFiles.length; i++) {
    if (!fromFolder && fileQueue.value.length >= MAX_BATCH_UPLOAD_COUNT) {
      warnings.push(`单次最多选择 ${MAX_BATCH_UPLOAD_COUNT} 份文件`)
      break
    }
    const file = sourceFiles[i]
    const relativePath = file.webkitRelativePath || ''
    const displayName = relativePath || file.name
    const dotIdx = file.name ? file.name.lastIndexOf('.') : -1
    const ext = dotIdx !== -1 ? file.name.slice(dotIdx + 1).toLowerCase() : ''
    if (ext === 'doc') {
      warnings.push(`「${displayName}」为旧版 .doc 格式，请另存为 .docx 后上传`)
      continue
    }
    if (ext === 'ppt') {
      warnings.push(`「${displayName}」为旧版 .ppt 格式，请另存为 .pptx 后上传`)
      continue
    }
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      warnings.push(`「${displayName}」格式不支持，仅支持 ${ALLOWED_EXTENSIONS.join(' / ')}`)
      continue
    }
    if (file.size <= 0) {
      warnings.push(`「${displayName}」为空文件，已跳过`)
      continue
    }
    const isImage = isImageExtension(ext)
    const isVideo = isVideoExtension(ext)
    const maxBytes = isImage ? MAX_IMAGE_SIZE_BYTES : isVideo ? MAX_VIDEO_SIZE_BYTES : MAX_FILE_SIZE_BYTES
    const maxMb = isImage ? MAX_IMAGE_SIZE_MB : isVideo ? MAX_VIDEO_SIZE_MB : MAX_FILE_SIZE_MB
    if (file.size > maxBytes) {
      warnings.push(`「${displayName}」超过 ${maxMb}MB 限制`)
      continue
    }
    const fileKey = relativePath || file.name
    const exists = fileQueue.value.some((item) => item.fileKey === fileKey && item.size === file.size)
    if (exists) {
      warnings.push(`「${displayName}」已在列表中`)
      continue
    }
    fileQueue.value.push({
      uid: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      rawFile: file,
      fileKey,
      relativePath,
      fileName: file.name,
      title: dotIdx > 0 ? file.name.slice(0, dotIdx) : file.name,
      ext,
      isImage,
      isVideo,
      size: file.size,
      status: 'ready',
      progress: 0,
      stageText: '',
      errorMsg: ''
    })
  }
  if (warnings.length > 0) {
    ElMessage.warning(warnings[0])
  }
}

function removeFileItem(uid) {
  fileQueue.value = fileQueue.value.filter((item) => item.uid !== uid)
}

function clearFileQueue() {
  fileQueue.value = []
}

async function handleSubmit() {
  if (props.categories.length > 0 && !categoryId.value) {
    ElMessage.warning('请选择所属分类')
    return
  }
  if (scopeType.value === 'DEPT' && (!deptIds.value || deptIds.value.length === 0)) {
    ElMessage.warning('请至少勾选一个可见部门')
    return
  }
  if (activeTab.value === 'FILE') {
    await submitFileBatch()
  } else {
    await submitTextNote()
  }
}

async function submitFileBatch() {
  const targets = pendingFiles.value
  if (targets.length === 0) return

  for (let i = 0; i < targets.length; i++) {
    if (!targets[i].title || !targets[i].title.trim()) {
      ElMessage.warning(`请填写「${targets[i].fileName}」的标题`)
      return
    }
  }

  submitting.value = true
  const createdDocs = []
  let successCount = 0
  let failCount = 0
  let cursor = 0
  const workers = []
  const workerCount = Math.min(UPLOAD_CONCURRENCY_LIMIT, targets.length)

  const runWorker = async () => {
    while (cursor < targets.length) {
      const item = targets[cursor++]
      try {
        item.status = 'uploading'
        item.progress = 0
        item.stageText = item.isImage ? '正在上传图片并生成缩略图...' : '等待初始化分片上传'
        item.errorMsg = ''

        const options = {
          ...mediaMetadata.value,
          title: item.title.trim(),
          categoryId: categoryId.value || 0,
          scopeType: scopeType.value,
          deptIds: deptIds.value,
          mediaType: item.isVideo ? 'VIDEO' : 'FILE'
        }
        let result
        if (item.isImage) {
          const response = await uploadKbMediaImage(item.rawFile, options, (progressEvent) => {
            if (progressEvent && progressEvent.total) {
              item.progress = Math.min(99, Math.round((progressEvent.loaded * 100) / progressEvent.total))
            }
          })
          result = { document: response?.data }
        } else {
          result = await uploadFileWithResume(item.rawFile, {
            ...options,
            onStage: (text) => {
              item.stageText = text
            },
            onProgress: (progress) => {
              item.progress = progress
            }
          })
        }
        item.status = 'success'
        item.progress = 100
        item.stageText = ''
        successCount++
        if (result.document) createdDocs.push(result.document)
      } catch (err) {
        item.status = 'error'
        item.stageText = ''
        const message = err?.message || '上传失败'
        item.errorMsg = (item.isImage ? '可点击确认上传重试：' : '可点击确认上传续传：') + message
        failCount++
      }
    }
  }

  for (let w = 0; w < workerCount; w++) {
    workers.push(runWorker())
  }
  await Promise.all(workers)
  submitting.value = false

  if (successCount > 0) {
    emit('uploaded', createdDocs)
  }
  if (failCount === 0) {
    ElMessage.success(`已上传 ${successCount} 份资料`)
    emit('update:modelValue', false)
  } else {
    ElMessage.warning(`上传完成：成功 ${successCount} 份，失败 ${failCount} 份`)
  }
}

async function submitTextNote() {
  const valid = await textFormRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const res = await createKbTextNote({
      title: textForm.title.trim(),
      content: textForm.content.trim(),
      categoryId: categoryId.value || 0,
      scopeType: scopeType.value,
      deptIds: scopeType.value === 'DEPT' ? deptIds.value : []
    })
    emit('uploaded', res?.data ? [res.data] : [])
    ElMessage.success('资料已录入')
    emit('update:modelValue', false)
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.mode-tabs-wrap {
  display: flex;
  justify-content: center;
  margin-bottom: 16px;
}

.mode-segmented {
  display: inline-grid;
  grid-template-columns: repeat(2, minmax(140px, 1fr));
  padding: 4px;
  border-radius: 11px;
  background: linear-gradient(180deg, #ebf1fc 0%, #f1f6fe 100%);
  border: 1px solid var(--wxb-border);
}

.mode-tab-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 18px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-sm);
  font-weight: 500;
  cursor: pointer;
  transition: all 0.18s ease;
}

.mode-tab-btn:hover:not(:disabled) {
  color: var(--wxb-text-primary);
}

.mode-tab-btn.is-active {
  background: #ffffff;
  border-color: rgba(29, 99, 237, 0.16);
  color: var(--wxb-primary);
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(29, 99, 237, 0.12);
}

.mode-tab-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.dropzone {
  border: 1.5px dashed var(--wxb-border-hover);
  border-radius: var(--wxb-radius-md);
  background: var(--wxb-bg-subtle);
  padding: 24px 16px;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}

.dropzone:hover:not(.is-disabled),
.dropzone.is-dragging {
  border-color: var(--wxb-primary);
  background: var(--wxb-primary-softer);
}

.dropzone.is-disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.dropzone-icon {
  color: var(--wxb-primary);
  margin-bottom: 6px;
}

.dropzone-title {
  font-size: var(--wxb-font-sm);
  color: var(--wxb-text-regular);
}

.link-text {
  color: var(--wxb-primary);
  font-weight: 600;
}

.action-separator {
  color: var(--wxb-border);
  margin: 0 6px;
}

.dropzone-hint {
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-muted);
  margin-top: 4px;
}

.file-queue-wrap {
  margin-top: 14px;
}

.queue-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-secondary);
  margin-bottom: 6px;
}

.file-queue-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 210px;
  overflow-y: auto;
}

.file-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--wxb-radius-sm);
  border: 1px solid var(--wxb-border-light);
  background: #ffffff;
}

.file-card.is-success {
  border-color: #a7f3d0;
  background: #f3fcf7;
}

.file-card.is-error {
  border-color: #fecaca;
  background: #fef2f2;
}

.ext-badge {
  width: 38px;
  height: 30px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.ext-badge.ext-word { background: #edf4ff; color: #1d63ed; }
.ext-badge.ext-pdf { background: #fef2f2; color: #dc2626; }
.ext-badge.ext-ppt { background: #fff7ed; color: #ea580c; }
.ext-badge.ext-text { background: #f1f5f9; color: #475569; }
.ext-badge.ext-md { background: #ecfdf3; color: #059669; }
.ext-badge.ext-image { background: #fdf4ff; color: #a21caf; }
.ext-badge.ext-video { background: #edf4ff; color: #1d63ed; }

.file-card-main {
  flex: 1;
  min-width: 0;
}

.file-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.title-inline-input {
  flex: 1;
}

.file-size-label {
  color: var(--wxb-text-muted);
  flex-shrink: 0;
}

.file-status-line {
  margin-top: 4px;
  font-size: var(--wxb-font-xs);
}

.status-text.success {
  color: #12b76a;
}

.status-text.error {
  color: #ef4444;
}

.mini-progress {
  margin-top: 5px;
}

.upload-stage-text {
  margin-top: 3px;
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-secondary);
}

.remove-btn {
  color: var(--wxb-text-muted);
  padding: 4px;
}

.remove-btn:hover {
  color: var(--el-color-danger);
}

.textarea-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.char-counter {
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-muted);
  font-weight: 400;
}

.image-metadata-config {
  margin-top: 14px;
  padding: 10px 12px;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-sm);
  background: var(--wxb-bg-subtle);
}

.metadata-tip {
  margin: 6px 0 10px;
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-secondary);
}

.meta-config-box {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--wxb-border-light);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.config-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.config-row.is-column {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}

.config-label {
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  color: var(--wxb-text-primary);
  white-space: nowrap;
}

.required-star {
  color: var(--el-color-danger);
}

.fallback-cat-hint {
  font-size: var(--wxb-font-xs);
}
</style>
