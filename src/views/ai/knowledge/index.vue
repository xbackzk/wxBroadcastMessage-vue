<template>
  <div class="page kb-page">
    <AppPageCard>
      <template #toolbar>
        <div class="kb-top-bar">
          <div class="scope-tabs" role="tablist" aria-label="知识库可见范围筛选">
            <button
              v-for="item in scopeNavItems"
              :key="item.value"
              type="button"
              role="tab"
              class="scope-tab"
              :class="{ 'is-active': queryParams.scopeType === item.value }"
              :aria-selected="queryParams.scopeType === item.value"
              @click="selectScopeFilter(item.value)"
            >
              <span>{{ item.label }}</span>
              <span class="tab-count">{{ item.count }}</span>
            </button>
          </div>

          <div class="top-actions">
            <span v-if="processingIdsOnPage.length > 0" class="processing-pill">
              <el-icon class="is-loading"><Loading /></el-icon>
              <span>{{ processingIdsOnPage.length }} 份处理中</span>
            </span>
            <el-button icon="Refresh" :loading="loading" @click="refreshAll">刷新</el-button>
            <el-button v-if="!readOnly" type="primary" icon="Upload" @click="openUploadDialog">
              上传资料
            </el-button>
          </div>
        </div>
      </template>

      <div class="kb-filter-bar">
        <el-input
          v-model="queryParams.keyword"
          clearable
          prefix-icon="Search"
          placeholder="搜索资料标题或文件名"
          class="wxb-field-md"
          @input="handleKeywordInput"
          @clear="handleFilterChange"
          @keyup.enter="handleQuery"
        />

        <el-select
          v-if="categories.length > 0"
          v-model="queryParams.categoryId"
          clearable
          placeholder="全部分类"
          class="wxb-field-sm"
          @change="handleFilterChange"
        >
          <el-option v-for="cat in categories" :key="cat.id" :label="cat.name" :value="cat.id" />
        </el-select>

        <el-select
          v-model="queryParams.parseStatus"
          clearable
          placeholder="全部状态"
          class="wxb-field-sm"
          @change="handleFilterChange"
        >
          <el-option label="排队中" value="PENDING" />
          <el-option label="解析中" value="PARSING" />
          <el-option label="切分中" value="CHUNKING" />
          <el-option label="入库中" value="EMBEDDING" />
          <el-option label="视频转码中" value="TRANSCODING" />
          <el-option label="已就绪" value="READY" />
          <el-option label="失败" value="FAILED" />
        </el-select>

        <el-select
          v-model="queryParams.fileExt"
          clearable
          placeholder="全部格式"
          class="wxb-field-sm"
          @change="handleFilterChange"
        >
          <el-option label="Word" value="docx" />
          <el-option label="PDF" value="pdf" />
          <el-option label="PPT" value="pptx" />
          <el-option label="TXT" value="txt" />
          <el-option label="Markdown" value="md" />
          <el-option label="JPG 图片" value="jpg" />
          <el-option label="PNG 图片" value="png" />
          <el-option label="GIF 图片" value="gif" />
          <el-option label="BMP 图片" value="bmp" />
          <el-option label="MP4 视频" value="mp4" />
          <el-option label="MOV 视频" value="mov" />
          <el-option label="WebM 视频" value="webm" />
          <el-option label="在线笔记" value="note" />
        </el-select>

        <el-button type="primary" icon="Search" :loading="loading" @click="handleQuery">查询</el-button>
        <el-button v-if="hasActiveFilters" link type="primary" @click="resetFilters">重置筛选</el-button>
      </div>

      <AppTable
        v-model:page="queryParams.pageNum"
        v-model:page-size="queryParams.pageSize"
        :data="documentList"
        :loading="loading"
        :total="total"
        row-key="id"
        empty-text="暂无知识库资料，点击右上角「上传资料」添加"
        @page-change="fetchDocuments"
      >
        <el-table-column label="资料标题" min-width="240" align="center">
          <template #default="{ row }">
            <div class="doc-cell">
              <span class="file-ext-pill" :class="getExtMeta(row.fileExt).className">
                {{ getExtMeta(row.fileExt).label }}
              </span>
              <span class="doc-title-text" :title="row.title">{{ row.title }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="所属分类" min-width="110" align="center">
          <template #default="{ row }">{{ getCategoryLabel(row) }}</template>
        </el-table-column>

        <el-table-column label="可见权限" width="124" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <el-tooltip
              v-if="row.scopeType === 'DEPT' && row.deptNames && row.deptNames.length > 0"
              :content="'授权部门：' + row.deptNames.join('、')"
              placement="top"
            >
              <StatusTag
                :text="`${getScopeInfo(row.scopeType).shortLabel}(${row.deptNames.length})`"
                :type="getScopeInfo(row.scopeType).tagType"
                effect="light"
              />
            </el-tooltip>
            <StatusTag
              v-else
              :text="getScopeInfo(row.scopeType).shortLabel"
              :type="getScopeInfo(row.scopeType).tagType"
              effect="light"
            />
          </template>
        </el-table-column>

        <el-table-column label="解析状态" width="136" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="status-cell">
              <div class="status-line">
                <StatusTag
                  :text="
                    (row.sourceType === 'IMAGE' || row.sourceType === 'VIDEO') && row.isEnabled === 0
                      ? 'AI 已停用'
                      : getStatusInfo(row.parseStatus).label
                  "
                  :type="
                    (row.sourceType === 'IMAGE' || row.sourceType === 'VIDEO') && row.isEnabled === 0
                      ? 'info'
                      : getStatusInfo(row.parseStatus).tagType
                  "
                  dot
                />
                <el-tooltip
                  v-if="row.parseStatus === 'FAILED' && row.errorMsg"
                  :content="row.errorMsg"
                  placement="top"
                >
                  <el-icon class="error-hint-icon"><Warning /></el-icon>
                </el-tooltip>
              </div>
              <el-progress
                v-if="isProcessing(row.parseStatus)"
                :percentage="row.progress || 10"
                :stroke-width="3"
                :show-text="false"
                class="status-mini-bar"
              />
            </div>
          </template>
        </el-table-column>

        <el-table-column label="切片数" width="96" align="center">
          <template #default="{ row }">
            <span v-if="row.chunkCount > 0">{{ row.chunkCount }} 段</span>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>

        <el-table-column label="文件大小" width="106" align="center">
          <template #default="{ row }">
            <span class="mono muted">{{ formatSize(row.fileSize) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="上传人" width="112" align="center">
          <template #default="{ row }">{{ fmtText(row.ownerName) }}</template>
        </el-table-column>

        <el-table-column label="更新时间" width="146" align="center">
          <template #default="{ row }">
            <span class="mono muted">{{ formatShortTime(row.updatedAt || row.createdAt) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="186" align="center" fixed="right" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button
                v-if="row.sourceType === 'IMAGE' || row.sourceType === 'VIDEO'"
                link
                type="primary"
                @click="openMediaDialog(row)"
              >
                {{ row.sourceType === 'VIDEO' ? '视频' : '图片' }}
              </el-button>
              <el-button v-else link type="primary" @click="openChunkDrawer(row)">切片</el-button>
              <el-button v-if="canManageDoc(row)" link type="primary" @click="openScopeDialog(row)">
                权限
              </el-button>
              <el-button
                v-if="canManageDoc(row) && row.parseStatus === 'FAILED'"
                link
                type="warning"
                @click="handleRetry(row)"
              >
                重试
              </el-button>
              <el-button v-if="canManageDoc(row)" link type="danger" @click="handleDelete(row)">
                删除
              </el-button>
            </div>
          </template>
        </el-table-column>
      </AppTable>
    </AppPageCard>

    <UploadKnowledgeDialog
      v-model="uploadDialogVisible"
      :categories="categories"
      :default-category-id="queryParams.categoryId"
      :dept-options="deptOptions"
      :is-admin="isAdmin"
      @uploaded="handleUploaded"
    />

    <ScopeConfigDialog
      v-model="scopeDialogVisible"
      :document="activeDocument"
      :dept-options="deptOptions"
      :is-admin="isAdmin"
      @saved="refreshAll"
    />

    <MediaDetailDialog
      v-model="mediaDialogVisible"
      :document="activeDocument"
      :can-manage="activeDocument ? canManageDoc(activeDocument) : false"
      @saved="refreshAll"
    />

    <ChunkPreviewDrawer
      v-model="chunkDrawerVisible"
      :document="activeDocument"
      :can-manage="activeDocument ? canManageDoc(activeDocument) : false"
    />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { fmtText } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import StatusTag from '@/components/common/StatusTag.vue'
import { getAiDeptTreeselect, getAiDicts } from '@/api/ai/meta'
import {
  deleteKbDocument,
  getKbDocumentStatusBatch,
  getKbSummary,
  listKbDocuments,
  retryKbDocument,
  retryKbMedia
} from '@/api/ai/knowledge'
import {
  PARSE_STATUS_META,
  formatFileSize,
  getFileExtMeta,
  getScopeMeta,
  isProcessingStatus
} from './constants'
import UploadKnowledgeDialog from './components/UploadKnowledgeDialog.vue'
import ScopeConfigDialog from './components/ScopeConfigDialog.vue'
import ChunkPreviewDrawer from './components/ChunkPreviewDrawer.vue'
import MediaDetailDialog from './components/MediaDetailDialog.vue'

const userStore = useUserStore()
const currentUserId = computed(() => Number(userStore.userInfo?.id || 0))
const isAdmin = computed(() => userStore.isAdmin)
const readOnly = computed(() => userStore.isReadOnly)

const loading = ref(false)
const categories = ref([])
const deptOptions = ref([])
const documentList = ref([])
const total = ref(0)

const summary = ref({
  totalDocs: 0,
  readyDocs: 0,
  processingDocs: 0,
  failedDocs: 0,
  totalChunks: 0,
  scopeCounts: {
    PUBLIC: 0,
    DEPT: 0,
    PERSONAL: 0,
    ADMIN_ONLY: 0
  }
})

const queryParams = reactive({
  pageNum: 1,
  pageSize: 20,
  keyword: '',
  categoryId: null,
  scopeType: 'ALL',
  parseStatus: '',
  fileExt: ''
})

const uploadDialogVisible = ref(false)
const scopeDialogVisible = ref(false)
const mediaDialogVisible = ref(false)
const chunkDrawerVisible = ref(false)
const activeDocument = ref(null)

let keywordTimer = null
let pollTimer = null
let pollingInFlight = false

const hasActiveFilters = computed(() =>
  Boolean(
    queryParams.keyword ||
      queryParams.parseStatus ||
      queryParams.fileExt ||
      queryParams.categoryId ||
      queryParams.scopeType !== 'ALL'
  )
)

const scopeNavItems = computed(() => {
  const counts = summary.value.scopeCounts || {}
  const items = [
    { value: 'ALL', label: '全部', count: summary.value.totalDocs || 0 },
    { value: 'PUBLIC', label: '公开', count: counts.PUBLIC || 0 },
    { value: 'DEPT', label: '部门', count: counts.DEPT || 0 },
    { value: 'PERSONAL', label: '我的隐私', count: counts.PERSONAL || 0 }
  ]
  if (isAdmin.value) {
    items.push({ value: 'ADMIN_ONLY', label: '仅管理员', count: counts.ADMIN_ONLY || 0 })
  }
  return items
})

const processingIdsOnPage = computed(() =>
  documentList.value.filter((item) => isProcessingStatus(item.parseStatus)).map((item) => item.id)
)

watch(
  processingIdsOnPage,
  (ids) => {
    if (ids.length > 0) {
      if (!pollTimer) {
        pollTimer = setInterval(pollProcessingStatuses, 4000)
      }
    } else {
      stopStatusPolling()
    }
  },
  { immediate: true }
)

onMounted(() => {
  refreshAll()
})

onBeforeUnmount(() => {
  if (keywordTimer) clearTimeout(keywordTimer)
  stopStatusPolling()
})

function stopStatusPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function refreshAll() {
  fetchCategories()
  fetchDeptTree()
  fetchSummary()
  fetchDocuments()
}

async function fetchCategories() {
  try {
    const res = await getAiDicts('aiKnowledgeBase')
    const list = Array.isArray(res?.data) ? res.data : []
    categories.value = list.map((item) => ({
      id: Number(item.dictValue),
      name: item.dictLabel
    }))
  } catch {
    categories.value = []
  }
}

async function fetchDeptTree() {
  try {
    const res = await getAiDeptTreeselect()
    deptOptions.value = Array.isArray(res?.data) ? res.data : []
  } catch {
    deptOptions.value = []
  }
}

async function fetchSummary() {
  try {
    const res = await getKbSummary()
    if (res?.data) {
      summary.value = res.data
    }
  } catch {
    // 保留现有统计
  }
}

async function fetchDocuments() {
  loading.value = true
  try {
    const params = {
      pageNum: queryParams.pageNum,
      pageSize: queryParams.pageSize
    }
    if (queryParams.keyword && queryParams.keyword.trim()) {
      params.keyword = queryParams.keyword.trim()
    }
    if (queryParams.categoryId) {
      params.categoryId = queryParams.categoryId
    }
    if (queryParams.scopeType && queryParams.scopeType !== 'ALL') {
      params.scopeType = queryParams.scopeType
    }
    if (queryParams.parseStatus) {
      params.parseStatus = queryParams.parseStatus
    }
    if (queryParams.fileExt) {
      params.fileExt = queryParams.fileExt
    }
    const res = await listKbDocuments(params)
    documentList.value = res?.rows || []
    total.value = typeof res?.total === 'number' ? res.total : 0
  } catch {
    documentList.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

async function pollProcessingStatuses() {
  const ids = processingIdsOnPage.value
  if (ids.length === 0 || pollingInFlight) {
    if (ids.length === 0) stopStatusPolling()
    return
  }
  pollingInFlight = true
  try {
    const res = await getKbDocumentStatusBatch(ids)
    const updates = res?.data || []
    const updateMap = {}
    updates.forEach((u) => {
      updateMap[u.id] = u
    })
    let changedToTerminal = false
    documentList.value.forEach((row) => {
      const next = updateMap[row.id]
      if (next) {
        row.parseStatus = next.parseStatus
        row.progress = next.progress
        row.chunkCount = next.chunkCount
        row.charCount = next.charCount
        row.errorMsg = next.errorMsg
        if (!isProcessingStatus(next.parseStatus)) {
          changedToTerminal = true
        }
      }
    })
    if (changedToTerminal) {
      fetchSummary()
    }
  } catch {
    // 轮询失败静默忽略，下轮重试
  } finally {
    pollingInFlight = false
  }
}

function selectScopeFilter(scope) {
  queryParams.scopeType = scope
  queryParams.pageNum = 1
  fetchDocuments()
}

function handleKeywordInput() {
  if (keywordTimer) clearTimeout(keywordTimer)
  keywordTimer = setTimeout(() => {
    queryParams.pageNum = 1
    fetchDocuments()
  }, 300)
}

function handleQuery() {
  if (keywordTimer) {
    clearTimeout(keywordTimer)
    keywordTimer = null
  }
  queryParams.pageNum = 1
  fetchSummary()
  fetchDocuments()
}

function handleFilterChange() {
  queryParams.pageNum = 1
  fetchDocuments()
}

function resetFilters() {
  queryParams.keyword = ''
  queryParams.categoryId = null
  queryParams.scopeType = 'ALL'
  queryParams.parseStatus = ''
  queryParams.fileExt = ''
  queryParams.pageNum = 1
  fetchDocuments()
}

function handleUploaded() {
  queryParams.pageNum = 1
  refreshAll()
}

function openUploadDialog() {
  uploadDialogVisible.value = true
}

function openChunkDrawer(doc) {
  activeDocument.value = doc
  chunkDrawerVisible.value = true
}

function openScopeDialog(doc) {
  activeDocument.value = doc
  scopeDialogVisible.value = true
}

function openMediaDialog(doc) {
  activeDocument.value = doc
  mediaDialogVisible.value = true
}

async function handleRetry(doc) {
  if (doc.sourceType === 'VIDEO') {
    await retryKbMedia(doc.id)
  } else {
    await retryKbDocument(doc.id)
  }
  ElMessage.success('已重新提交处理')
  refreshAll()
}

async function handleDelete(doc) {
  const extra =
    doc.sourceType === 'IMAGE'
      ? '原图、缩略图及安装信息将同步移除。'
      : doc.sourceType === 'VIDEO'
        ? '原视频、播放文件、封面及安装信息将同步移除。'
        : '关联切片将同步移除。'
  try {
    await ElMessageBox.confirm(`确认删除「${doc.title}」吗？${extra}`, '删除确认', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await deleteKbDocument(doc.id)
  ElMessage.success('已删除')
  refreshAll()
}

function getCategoryLabel(row) {
  if (row.categoryName) return row.categoryName
  const matched = categories.value.find((c) => c.id === Number(row.categoryId))
  return matched ? matched.name : '未分类'
}

function canManageDoc(doc) {
  if (readOnly.value) return false
  if (isAdmin.value) return true
  return Boolean(doc && Number(doc.ownerUserId) === currentUserId.value)
}

function getExtMeta(ext) {
  return getFileExtMeta(ext)
}

function getScopeInfo(scopeType) {
  return getScopeMeta(scopeType)
}

function getStatusInfo(status) {
  return PARSE_STATUS_META[status] || PARSE_STATUS_META.PENDING
}

function isProcessing(status) {
  return isProcessingStatus(status)
}

function formatSize(bytes) {
  return formatFileSize(bytes)
}

function formatShortTime(str) {
  if (!str) return '—'
  const text = String(str)
  return text.length >= 16 ? text.slice(5, 16) : text
}
</script>

<style scoped>
.kb-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--wxb-border-light);
  flex-wrap: wrap;
}

.scope-tabs {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 3px;
  padding: 4px;
  border-radius: 12px;
  background: linear-gradient(180deg, #ebf1fc 0%, #f1f6fe 100%);
  border: 1px solid var(--wxb-border);
  box-shadow: inset 0 1px 2px rgba(15, 58, 141, 0.04);
}

.scope-tab {
  border: 1px solid transparent;
  background: transparent;
  padding: 6px 14px;
  border-radius: 8px;
  font-size: var(--wxb-font-sm);
  font-weight: 500;
  color: var(--wxb-text-secondary);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  transition: all 0.18s ease;
}

.scope-tab:hover {
  color: var(--wxb-text-primary);
}

.scope-tab.is-active {
  background: linear-gradient(180deg, #ffffff 0%, #f9fbff 100%);
  border-color: rgba(29, 99, 237, 0.16);
  color: var(--wxb-primary);
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(29, 99, 237, 0.12), 0 1px 2px rgba(15, 58, 141, 0.05);
}

.tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(100, 118, 146, 0.1);
  color: var(--wxb-text-secondary);
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
}

.scope-tab.is-active .tab-count {
  background: rgba(29, 99, 237, 0.12);
  color: var(--wxb-primary);
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.processing-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--wxb-font-xs);
  font-weight: 500;
  color: var(--wxb-primary);
  background: var(--wxb-primary-soft);
  border: 1px solid var(--wxb-primary-border);
  padding: 5px 11px;
  border-radius: 999px;
}

.kb-filter-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.doc-cell {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  max-width: 100%;
}

.file-ext-pill {
  width: 40px;
  height: 22px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.file-ext-pill.ext-word { background: #edf4ff; color: #1d63ed; }
.file-ext-pill.ext-pdf { background: #fef2f2; color: #dc2626; }
.file-ext-pill.ext-ppt { background: #fff7ed; color: #ea580c; }
.file-ext-pill.ext-text { background: #f1f5f9; color: #475569; }
.file-ext-pill.ext-md { background: #ecfdf3; color: #059669; }
.file-ext-pill.ext-note { background: #eff6ff; color: #1d4ed8; }
.file-ext-pill.ext-image { background: #fdf4ff; color: #a21caf; }
.file-ext-pill.ext-video { background: #edf4ff; color: #1d63ed; }

.doc-title-text {
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  color: var(--wxb-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-cell {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.status-line {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
}

.error-hint-icon {
  color: var(--el-color-danger);
  font-size: 14px;
  cursor: pointer;
}

.status-mini-bar {
  width: 96px;
}
</style>
