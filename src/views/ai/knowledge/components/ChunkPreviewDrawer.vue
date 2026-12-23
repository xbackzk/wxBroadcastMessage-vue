<template>
  <el-drawer
    :model-value="modelValue"
    :with-header="false"
    direction="rtl"
    size="min(94vw, 860px)"
    class="kb-chunk-drawer"
    append-to-body
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="document" class="drawer-shell">
      <header class="hero-header">
        <div class="hero-topline">
          <div class="eyebrow">
            <span class="eyebrow-dot" />
            <span>PARENT–CHILD INDEX</span>
          </div>
          <el-button text circle class="close-btn" @click="emit('update:modelValue', false)">
            <el-icon :size="18"><Close /></el-icon>
          </el-button>
        </div>

        <h2 class="doc-heading" :title="document.title">{{ document.title }}</h2>
        <div class="document-meta">
          <StatusTag :text="scopeMeta.shortLabel" :type="scopeMeta.tagType" effect="light" />
          <span class="meta-divider" />
          <span>父子切片预览</span>
        </div>

        <div class="stat-grid">
          <div class="stat-item">
            <span class="stat-value">{{ total }}</span>
            <span class="stat-label">父切片</span>
          </div>
          <div class="stat-item">
            <span class="stat-value">{{ document.chunkCount || 0 }}</span>
            <span class="stat-label">检索子切片</span>
          </div>
          <div class="stat-item">
            <span class="stat-value">{{ formatNumber(document.charCount) }}</span>
            <span class="stat-label">正文字符</span>
          </div>
        </div>

        <div class="retrieval-note">
          <div class="note-icon">
            <el-icon :size="16"><Connection /></el-icon>
          </div>
          <div>
            <strong>子切片精准召回，父切片补全上下文</strong>
            <p>命中任意子切片后，AI 会读取同一父切片下所有已启用的内容。</p>
          </div>
        </div>

        <div class="filter-panel">
          <el-input
            v-model="keyword"
            clearable
            prefix-icon="Search"
            placeholder="搜索章节标题或子切片正文"
            @input="handleFilterInput"
            @clear="handleFilterNow"
          />
          <el-select v-model="enabledFilter" class="status-select" @change="handleFilterNow">
            <el-option label="全部状态" value="ALL" />
            <el-option label="已启用" :value="1" />
            <el-option label="已停用" :value="0" />
          </el-select>
        </div>
      </header>

      <div v-loading="loading" class="drawer-body">
        <div v-if="!loading && parents.length === 0" class="empty-state">
          <el-empty
            :description="document.parseStatus === 'READY' ? '暂无匹配的切片，调整关键词或状态筛选后再试' : '文档解析完成后即可查看父子切片'"
            :image-size="68"
          />
        </div>

        <div v-else class="parent-list">
          <section
            v-for="parent in parents"
            :key="parent.id"
            class="parent-card"
            :class="{ 'is-open': isExpanded(parent) }"
          >
            <button type="button" class="parent-summary" @click="toggleParent(parent)">
              <span class="parent-number">
                <small>PARENT</small>
                <strong>{{ padIndex(parent.parentIndex + 1) }}</strong>
              </span>
              <span class="parent-main">
                <span v-if="parentPath(parent)" class="parent-path">{{ parentPath(parent) }}</span>
                <span class="parent-heading">{{ parentTitle(parent) }}</span>
                <span class="parent-stats">
                  <span><el-icon><Files /></el-icon>{{ parent.childCount || 0 }} 个子切片</span>
                  <span><el-icon><CircleCheck /></el-icon>{{ parent.enabledCount || 0 }} 个启用</span>
                  <span><el-icon><Tickets /></el-icon>{{ formatNumber(parent.charCount) }} 字</span>
                </span>
              </span>
              <span class="expand-control">
                <span>{{ isExpanded(parent) ? '收起' : '展开' }}</span>
                <el-icon class="expand-arrow"><ArrowDown /></el-icon>
              </span>
            </button>

            <div class="enable-track">
              <span :style="{ width: enabledPercent(parent) + '%' }" />
            </div>

            <div v-if="isExpanded(parent)" class="children-wrap">
              <div class="children-caption">
                <span>检索子切片</span>
                <span class="caption-line" />
                <span>{{ (parent.children || []).length }} 段当前内容</span>
              </div>

              <article
                v-for="child in parent.children || []"
                :key="child.id"
                class="child-card"
                :class="{ 'is-disabled': child.isEnabled === 0 }"
              >
                <div class="child-rail"><span /></div>
                <div class="child-main">
                  <div class="child-header">
                    <div class="child-identity">
                      <span class="child-index mono">C {{ padIndex(child.chunkIndex + 1) }}</span>
                      <span class="vector-badge" :class="{ 'is-off': child.isEnabled === 0 }">
                        <i />{{ child.isEnabled === 1 ? '参与向量检索' : '已退出检索' }}
                      </span>
                    </div>
                    <div class="child-actions">
                      <span class="child-size">{{ child.charCount }} 字</span>
                      <el-switch
                        :model-value="child.isEnabled === 1"
                        :disabled="!canManage || savingChunkId === child.id"
                        @change="(val) => toggleChunkEnabled(parent, child, val)"
                      />
                      <el-button
                        v-if="canManage && editingId !== child.id"
                        link
                        type="primary"
                        size="small"
                        icon="EditPen"
                        @click="startEdit(child)"
                      >
                        编辑
                      </el-button>
                    </div>
                  </div>

                  <div v-if="editingId === child.id" class="chunk-edit-box">
                    <el-input
                      v-model="editingContent"
                      type="textarea"
                      :rows="7"
                      maxlength="1200"
                      show-word-limit
                    />
                    <div class="edit-hint">保存后将重新计算该子切片的向量，父切片上下文会同步使用新正文。</div>
                    <div class="edit-footer">
                      <el-button size="small" @click="cancelEdit">取消</el-button>
                      <el-button
                        type="primary"
                        size="small"
                        :loading="savingChunkId === child.id"
                        @click="saveChunkContent(parent, child)"
                      >
                        保存并重建向量
                      </el-button>
                    </div>
                  </div>
                  <div v-else class="chunk-content">{{ child.content }}</div>
                </div>
              </article>
            </div>
          </section>
        </div>
      </div>

      <footer v-if="total > pageSize" class="drawer-footer">
        <span class="page-caption">按父切片分页</span>
        <el-pagination
          background
          layout="total, prev, pager, next"
          :total="total"
          :current-page="pageNum"
          :page-size="pageSize"
          @current-change="handlePageChange"
        />
      </footer>
    </div>
  </el-drawer>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import StatusTag from '@/components/common/StatusTag.vue'
import { getScopeMeta } from '../constants'
import { listKbChunks, updateKbChunk } from '@/api/ai/knowledge'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  document: { type: Object, default: null },
  canManage: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue'])

const loading = ref(false)
const keyword = ref('')
const enabledFilter = ref('ALL')
const pageNum = ref(1)
const pageSize = ref(6)
const total = ref(0)
const parents = ref([])
const expandedMap = reactive({})
const editingId = ref(null)
const editingContent = ref('')
const savingChunkId = ref(null)
let searchTimer = null

const scopeMeta = computed(() => getScopeMeta(props.document ? props.document.scopeType : 'PERSONAL'))

watch(
  () => props.modelValue,
  (val) => {
    if (val && props.document) {
      keyword.value = ''
      enabledFilter.value = 'ALL'
      pageNum.value = 1
      Object.keys(expandedMap).forEach((k) => delete expandedMap[k])
      editingId.value = null
      fetchChunks()
    }
  }
)

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

function padIndex(num) {
  return num < 10 ? `0${num}` : String(num)
}

function formatNumber(num) {
  return Number(num || 0).toLocaleString('zh-CN')
}

function headingParts(parent) {
  return String(parent.headingPath || '默认段落')
    .split('>')
    .map((item) => item.trim())
    .filter(Boolean)
}

function parentTitle(parent) {
  const parts = headingParts(parent)
  return parts[parts.length - 1] || '默认段落'
}

function parentPath(parent) {
  const parts = headingParts(parent)
  return parts.slice(0, -1).join(' / ')
}

function enabledPercent(parent) {
  if (!parent.childCount) return 0
  return Math.round(((parent.enabledCount || 0) * 100) / parent.childCount)
}

function isExpanded(parent) {
  return Boolean(expandedMap[parent.id])
}

function toggleParent(parent) {
  expandedMap[parent.id] = !expandedMap[parent.id]
}

function expandFirstParent() {
  Object.keys(expandedMap).forEach((k) => delete expandedMap[k])
  if (parents.value.length > 0) {
    expandedMap[parents.value[0].id] = true
  }
}

function handleFilterInput() {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    pageNum.value = 1
    fetchChunks()
  }, 280)
}

function handleFilterNow() {
  pageNum.value = 1
  fetchChunks()
}

function handlePageChange(page) {
  pageNum.value = page
  fetchChunks()
}

async function fetchChunks() {
  if (!props.document) return
  loading.value = true
  editingId.value = null
  try {
    const params = { pageNum: pageNum.value, pageSize: pageSize.value }
    if (keyword.value && keyword.value.trim()) params.keyword = keyword.value.trim()
    if (enabledFilter.value !== 'ALL') params.isEnabled = enabledFilter.value
    const res = await listKbChunks(props.document.id, params)
    parents.value = res?.rows || []
    total.value = typeof res?.total === 'number' ? res.total : 0
    expandFirstParent()
  } catch {
    parents.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

async function toggleChunkEnabled(parent, child, enabled) {
  const nextVal = enabled ? 1 : 0
  savingChunkId.value = child.id
  try {
    await updateKbChunk(child.id, { isEnabled: nextVal })
    parent.enabledCount = Math.max(0, (parent.enabledCount || 0) + (enabled ? 1 : -1))
    child.isEnabled = nextVal
    ElMessage.success(enabled ? '子切片已加入向量检索' : '子切片已退出检索与父切片上下文')
  } finally {
    savingChunkId.value = null
  }
}

function startEdit(child) {
  editingId.value = child.id
  editingContent.value = child.content
}

function cancelEdit() {
  editingId.value = null
  editingContent.value = ''
}

async function saveChunkContent(parent, child) {
  const trimmed = (editingContent.value || '').trim()
  if (trimmed.length < 5) {
    ElMessage.warning('子切片内容至少保留 5 个字符')
    return
  }
  savingChunkId.value = child.id
  try {
    await updateKbChunk(child.id, { content: trimmed })
    parent.charCount = (parent.charCount || 0) + trimmed.length - (child.charCount || 0)
    child.content = trimmed
    child.charCount = trimmed.length
    child.tokenCount = Math.max(5, Math.round(trimmed.length * 0.68))
    editingId.value = null
    ElMessage.success('正文与检索向量已更新')
  } finally {
    savingChunkId.value = null
  }
}
</script>

<style scoped>
:global(.kb-chunk-drawer .el-drawer__body) {
  padding: 0 !important;
  height: 100%;
  overflow: hidden;
}

.drawer-shell {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--wxb-bg-page);
  color: var(--wxb-text-primary);
}

.hero-header {
  flex-shrink: 0;
  padding: 20px 24px 18px;
  background:
    radial-gradient(circle at 92% 0%, rgba(29, 99, 237, 0.1), transparent 36%),
    linear-gradient(180deg, #f8fbff 0%, #ffffff 100%);
  border-bottom: 1px solid var(--wxb-border-light);
}

.hero-topline {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--wxb-text-secondary);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1.2px;
}

.eyebrow-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--wxb-primary);
  box-shadow: 0 0 0 4px rgba(29, 99, 237, 0.12);
}

.close-btn {
  color: var(--wxb-text-secondary);
}

.close-btn:hover {
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
}

.doc-heading {
  margin: 10px 0 8px;
  overflow: hidden;
  color: var(--wxb-text-primary);
  font-size: var(--wxb-font-lg);
  font-weight: 600;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.document-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
}

.meta-divider {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--wxb-border-hover);
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-top: 16px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  padding: 12px 14px;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  background: #ffffff;
  box-shadow: var(--wxb-shadow-card);
}

.stat-value {
  color: var(--wxb-primary-deep);
  font-size: var(--wxb-font-lg);
  font-weight: 700;
  line-height: 1.15;
}

.stat-label {
  margin-top: 4px;
  color: var(--wxb-text-muted);
  font-size: var(--wxb-font-xs);
}

.retrieval-note {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
  padding: 10px 14px;
  border: 1px solid var(--wxb-primary-border);
  border-radius: var(--wxb-radius-md);
  background: var(--wxb-primary-softer);
}

.note-icon {
  display: grid;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  place-items: center;
  border-radius: 8px;
  color: var(--wxb-primary);
  background: var(--wxb-primary-soft);
}

.retrieval-note strong {
  color: var(--wxb-primary-deep);
  font-size: var(--wxb-font-xs);
  font-weight: 600;
}

.retrieval-note p {
  margin: 2px 0 0;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
  line-height: 1.45;
}

.filter-panel {
  display: flex;
  gap: 10px;
  margin-top: 14px;
}

.filter-panel :deep(.el-input) {
  flex: 1;
}

.status-select {
  width: 132px;
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 18px 24px 24px;
}

.parent-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.parent-card {
  overflow: hidden;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  background: #ffffff;
  box-shadow: var(--wxb-shadow-card);
  transition: border-color 0.2s, box-shadow 0.2s;
}

.parent-card.is-open {
  border-color: var(--wxb-primary-border);
}

.parent-summary {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 14px;
  padding: 15px 18px;
  border: 0;
  color: inherit;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.parent-summary:hover {
  background: var(--wxb-bg-subtle);
}

.parent-number {
  display: flex;
  width: 50px;
  height: 54px;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--wxb-primary-border);
  border-radius: 10px;
  background: linear-gradient(145deg, #f5f9ff 0%, #e8f1ff 100%);
}

.parent-number small {
  color: var(--wxb-text-secondary);
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.7px;
}

.parent-number strong {
  margin-top: 2px;
  color: var(--wxb-primary);
  font-size: 19px;
  line-height: 1;
}

.parent-main {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
}

.parent-path {
  overflow: hidden;
  margin-bottom: 3px;
  color: var(--wxb-text-muted);
  font-size: var(--wxb-font-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.parent-heading {
  overflow: hidden;
  color: var(--wxb-text-primary);
  font-size: var(--wxb-font-base);
  font-weight: 600;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.parent-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 6px;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
}

.parent-stats span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.expand-control {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
}

.expand-arrow {
  transition: transform 0.2s;
}

.parent-card.is-open .expand-arrow {
  transform: rotate(180deg);
}

.enable-track {
  height: 2px;
  background: var(--wxb-border-light);
}

.enable-track span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #3b82f6 0%, #1d63ed 100%);
  transition: width 0.25s;
}

.children-wrap {
  padding: 14px 18px 18px;
  border-top: 1px solid var(--wxb-border-light);
  background: var(--wxb-bg-subtle);
}

.children-caption {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 12px 14px;
  color: var(--wxb-text-muted);
  font-size: var(--wxb-font-xs);
}

.children-caption > span:first-child {
  color: var(--wxb-text-regular);
  font-weight: 600;
}

.caption-line {
  width: 20px;
  height: 1px;
  background: var(--wxb-border);
}

.child-card {
  display: flex;
  margin-left: 14px;
  padding-bottom: 12px;
}

.child-card:last-child {
  padding-bottom: 0;
}

.child-card.is-disabled .child-main {
  opacity: 0.65;
  background: #f8fafc;
}

.child-card.is-disabled .child-rail span {
  background: var(--wxb-text-muted);
  box-shadow: 0 0 0 1px var(--wxb-border);
}

.child-rail {
  position: relative;
  width: 20px;
  flex-shrink: 0;
}

.child-rail::before {
  position: absolute;
  top: 0;
  bottom: -12px;
  left: 4px;
  width: 1px;
  content: '';
  background: var(--wxb-border);
}

.child-card:last-child .child-rail::before {
  bottom: 20px;
}

.child-rail span {
  position: absolute;
  z-index: 1;
  top: 18px;
  left: 0;
  width: 9px;
  height: 9px;
  border: 2px solid var(--wxb-bg-subtle);
  border-radius: 50%;
  background: var(--wxb-primary);
  box-shadow: 0 0 0 1px var(--wxb-primary-border);
}

.child-main {
  min-width: 0;
  flex: 1;
  padding: 12px 14px;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-sm);
  background: #ffffff;
}

.child-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.child-identity,
.child-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.child-index {
  color: var(--wxb-text-regular);
  font-weight: 700;
}

.vector-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  color: var(--wxb-primary);
  background: var(--wxb-primary-soft);
  font-size: 11px;
  font-weight: 500;
}

.vector-badge i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--wxb-primary);
}

.vector-badge.is-off {
  color: var(--wxb-text-muted);
  background: #f1f5f9;
}

.vector-badge.is-off i {
  background: var(--wxb-text-muted);
}

.child-size {
  color: var(--wxb-text-muted);
  font-size: var(--wxb-font-xs);
}

.chunk-content {
  color: var(--wxb-text-regular);
  font-size: var(--wxb-font-sm);
  line-height: 1.75;
  white-space: pre-wrap;
  word-break: break-word;
}

.edit-hint {
  margin-top: 6px;
  color: var(--wxb-text-muted);
  font-size: var(--wxb-font-xs);
}

.edit-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}

.empty-state {
  padding: 56px 20px;
}

.drawer-footer {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  border-top: 1px solid var(--wxb-border-light);
  background: #ffffff;
}

.page-caption {
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-secondary);
}
</style>
