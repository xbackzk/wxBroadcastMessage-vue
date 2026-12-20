<template>
  <div class="group-detail" v-loading="loading">
    <div class="detail-bar">
      <div class="detail-bar-left">
        <el-button v-if="showBack" class="back-btn" text circle icon="Back" @click="emit('back')" />
        <span v-if="showTitle" class="detail-group-name">{{ group?.display_name }}</span>
        <StatusTag v-if="group?.remark_name" :text="`备注 ${group.remark_name}`" type="primary" effect="plain" />
        <StatusTag :text="ambiguityLabel" :type="ambiguityType" effect="plain" />
        <StatusTag v-if="group?.search_name" :text="`搜索名 ${group.search_name}`" type="info" effect="plain" />
      </div>
      <div class="detail-bar-right">
        <span class="account-pill">所属账号：{{ accountLabel || '—' }}</span>
        <el-tooltip :disabled="group?.ambiguity !== 'SAME_NAME'" content="同名群未消歧，不能启用">
          <el-switch
            :model-value="group?.enabled"
            :disabled="readOnly || group?.ambiguity === 'SAME_NAME'"
            inline-prompt
            active-text="群级启用"
            inactive-text="群级停用"
            class="group-switch"
            :loading="toggling"
            @change="toggleGroup"
          />
        </el-tooltip>
        <el-button v-if="!readOnly" icon="Refresh" @click="load">刷新</el-button>
      </div>
    </div>

    <AppPageCard title="机构与发送顺序">
      <template #header-extra>
        <el-button v-if="!readOnly" icon="Plus" @click="addVisible = true">添加机构</el-button>
        <el-button v-if="!readOnly" type="primary" :disabled="!linksDirty" :loading="savingLinks" @click="saveLinks">
          保存顺序与启用
        </el-button>
      </template>

      <div v-if="links.length" class="sort-scroll">
        <div class="sort-table">
          <div class="sort-head">
            <span>拖拽</span>
            <span>顺序</span>
            <span>机构</span>
            <span>机构状态</span>
            <span>启用发送</span>
            <span>负责人</span>
            <span>备注</span>
            <span>操作</span>
          </div>
          <div
            v-for="(link, index) in links"
            :key="link.institution_id"
            class="sort-row"
            :class="{ dragging: dragIndex === index, 'drop-target': dropIndex === index && dragIndex !== index }"
            draggable="true"
            @dragstart="onDragStart(index)"
            @dragover.prevent="dropIndex = index"
            @dragleave="dropIndex = null"
            @drop="onDrop(index)"
            @dragend="onDragEnd"
          >
            <span class="sort-cell">
              <el-icon class="drag-handle" :size="18"><Rank /></el-icon>
            </span>
            <span class="sort-cell">
              <span class="seq-badge">{{ index + 1 }}</span>
            </span>
            <div class="sort-cell cell-stack">
              <span class="inst-name">{{ link.institution_display_name }}</span>
              <span class="cell-sub mono">{{ link.institution_code }} · 简称 {{ link.institution_short_name }}</span>
            </div>
            <div class="sort-cell">
              <StatusTag :text="link.institution_enabled ? '启用' : '停用'" :type="link.institution_enabled ? 'success' : 'info'" effect="plain" />
            </div>
            <div class="sort-cell cell-stack">
              <el-switch v-model="link.link.enabled" :disabled="readOnly" />
              <span v-if="link.link.enabled && link.link.enabled_by" class="cell-sub">
                {{ link.link.enabled_by }} · {{ fmtTime(link.link.enabled_at) }}
              </span>
            </div>
            <div class="sort-cell">
              <span :class="link.contacts.some((c) => c.enabled) ? '' : 'danger-text'">
                {{ link.contacts.filter((c) => c.enabled).length }} 人
                <template v-if="!link.contacts.some((c) => c.enabled)">（缺，会被拦截不发）</template>
              </span>
            </div>
            <div class="sort-cell">
              <el-input v-model="link.link.remark" placeholder="可选" :disabled="readOnly" />
            </div>
            <div class="sort-cell table-actions">
              <el-button link type="primary" @click="activeInstitution = String(link.institution_id)">负责人</el-button>
              <el-button v-if="!readOnly" link type="danger" @click="removeLink(index)">移除</el-button>
            </div>
          </div>
        </div>
      </div>
      <el-empty v-else description="这个群还没有挂机构" :image-size="64" />
    </AppPageCard>

    <AppPageCard title="负责人（按机构）">
      <el-empty v-if="!links.length" description="先添加机构" :image-size="64" />
      <el-tabs v-else v-model="activeInstitution">
        <el-tab-pane v-for="link in links" :key="link.institution_id" :name="String(link.institution_id)">
          <template #label>
            <span class="tab-label">
              <span>{{ link.institution_short_name }}</span>
              <el-badge v-if="!link.contacts.some((c) => c.enabled)" is-dot type="danger" />
            </span>
          </template>
          <ContactEditor
            :group-id="group.id"
            :institution-id="link.institution_id"
            :institution-name="link.institution_display_name"
            :contacts="link.contacts"
            :sibling-count="links.length - 1"
            @saved="onContactsSaved"
          />
        </el-tab-pane>
      </el-tabs>
    </AppPageCard>

    <AppDialog
      v-model="addVisible"
      title="添加机构"
      size="sm"
      confirm-text="添加"
      @confirm="addInstitutions"
    >
      <el-select v-model="selectedInstitutions" multiple filterable placeholder="选要挂到这个群的机构" style="width: 100%">
        <el-option
          v-for="inst in candidates"
          :key="inst.id"
          :label="`${inst.code} ${inst.display_name}${inst.enabled ? '' : '（已停用）'}`"
          :value="inst.id"
        />
      </el-select>
    </AppDialog>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { getGroupDetail, saveLinks as saveLinksApi, setGroupEnabled } from '@/api/group'
import { fmtTime } from '@/utils/format'
import ContactEditor from '@/components/ContactEditor.vue'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const props = defineProps({
  groupId: { type: Number, default: null },
  showBack: { type: Boolean, default: false },
  showTitle: { type: Boolean, default: true }
})

const emit = defineEmits(['back', 'changed', 'loaded'])
const readOnly = computed(() => useUserStore().isReadOnly)
const loading = ref(false)
const group = ref(null)
const accountLabel = ref('')
const links = ref([])
const savedLinks = ref('')
const institutions = ref([])
const activeInstitution = ref('')
const savingLinks = ref(false)
const toggling = ref(false)
const addVisible = ref(false)
const selectedInstitutions = ref([])
const dragIndex = ref(null)
const dropIndex = ref(null)

const ambiguityLabel = computed(() => (group.value?.ambiguity === 'SAME_NAME' ? '同名群' : group.value?.unique_verified_at ? '已验证唯一' : '未验证'))
const ambiguityType = computed(() => (group.value?.ambiguity === 'SAME_NAME' ? 'danger' : group.value?.unique_verified_at ? 'success' : 'info'))
const linksDirty = computed(() => JSON.stringify(links.value) !== savedLinks.value)
const candidates = computed(() => institutions.value.filter((inst) => !links.value.some((l) => l.institution_id === inst.id)))

async function load() {
  if (!props.groupId) return
  loading.value = true
  try {
    const detail = await getGroupDetail(props.groupId)
    group.value = detail.group
    accountLabel.value = detail.account_label || ''
    links.value = detail.links.map((l) => ({
      ...l,
      institution_id: l.link.institution_id,
      link: { ...l.link },
      contacts: l.contacts.map((c) => ({ ...c }))
    }))
    savedLinks.value = JSON.stringify(links.value)
    institutions.value = detail.institutions
    if (!links.value.some((l) => String(l.institution_id) === activeInstitution.value)) {
      activeInstitution.value = links.value.length ? String(links.value[0].institution_id) : ''
    }
    emit('loaded', detail.group)
  } finally {
    loading.value = false
  }
}

async function toggleGroup(enabled) {
  toggling.value = true
  try {
    await setGroupEnabled(props.groupId, enabled)
    ElMessage.success(enabled ? '群已启用' : '群已停用')
    await load()
    emit('changed')
  } finally {
    toggling.value = false
  }
}

async function saveLinks() {
  savingLinks.value = true
  try {
    await saveLinksApi(
      props.groupId,
      links.value.map((l, index) => ({ institution_id: l.institution_id, sort_order: index + 1, enabled: l.link.enabled, remark: l.link.remark }))
    )
    ElMessage.success('已保存')
    await load()
    emit('changed')
  } finally {
    savingLinks.value = false
  }
}

async function onContactsSaved() {
  await load()
  emit('changed')
}

function addInstitutions() {
  if (!selectedInstitutions.value.length) return
  selectedInstitutions.value.forEach((id) => {
    const inst = institutions.value.find((i) => i.id === id)
    links.value.push({
      institution_id: id,
      institution_code: inst.code,
      institution_display_name: inst.display_name,
      institution_short_name: inst.short_name,
      institution_enabled: inst.enabled,
      link: { enabled: true, remark: '' },
      contacts: []
    })
  })
  selectedInstitutions.value = []
  addVisible.value = false
}

function removeLink(index) {
  links.value.splice(index, 1)
}

function onDragStart(index) {
  dragIndex.value = index
}

/** 拖到哪一行就插到那个位置，松手后重新编号，保存时按数组顺序生成 sort_order */
function onDrop(index) {
  if (dragIndex.value === null || dragIndex.value === index) return
  const moved = links.value.splice(dragIndex.value, 1)[0]
  links.value.splice(index, 0, moved)
  onDragEnd()
}

function onDragEnd() {
  dragIndex.value = null
  dropIndex.value = null
}

watch(
  () => props.groupId,
  (id) => {
    activeInstitution.value = ''
    if (id) load()
  },
  { immediate: true }
)

defineExpose({ load })
</script>

<style scoped>
.group-detail {
  display: flex;
  flex-direction: column;
  gap: var(--wxb-page-gap);
}

.detail-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: clamp(10px, 1vw, 14px) clamp(12px, 1.2vw, 18px);
  border-radius: var(--wxb-radius-md);
  background: var(--wxb-bg-subtle);
  border: 1px solid var(--wxb-border-light);
}

.detail-bar-left,
.detail-bar-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.detail-group-name {
  font-size: var(--wxb-font-lg);
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.back-btn {
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
}

.account-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--wxb-primary-softer);
  border: 1px solid var(--wxb-primary-border);
  color: #244782;
  font-size: var(--wxb-font-xs);
  font-weight: 500;
}

.group-switch {
  --el-switch-off-color: #94a3b8;
}

.sort-scroll {
  width: 100%;
  overflow-x: auto;
}

.sort-table {
  min-width: 840px;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  overflow: hidden;
  background: #ffffff;
}

.sort-head,
.sort-row {
  display: grid;
  grid-template-columns: 56px 64px minmax(200px, 1.35fr) 104px 136px minmax(140px, 0.9fr) minmax(150px, 1fr) 140px;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
}

.sort-head {
  background: var(--wxb-bg-table-head);
  color: #1e3a66;
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  text-align: center;
  border-bottom: 1px solid var(--wxb-border-light);
}

.sort-row {
  background: #ffffff;
  border-bottom: 1px solid var(--wxb-border-light);
  transition: background-color 0.16s ease, box-shadow 0.16s ease;
}

.sort-row:nth-child(odd) {
  background: var(--wxb-bg-table-stripe);
}

.sort-row:last-child {
  border-bottom: none;
}

.sort-row:hover {
  background: var(--wxb-bg-table-hover);
}

.sort-row.dragging {
  opacity: 0.45;
}

.sort-row.drop-target {
  box-shadow: inset 0 0 0 2px var(--wxb-primary);
  background: var(--wxb-primary-soft);
}

.sort-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  min-width: 0;
}

.drag-handle {
  cursor: grab;
  color: var(--wxb-text-muted);
}

.drag-handle:hover {
  color: var(--wxb-primary);
}

.drag-handle:active {
  cursor: grabbing;
}

.seq-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
  font-weight: 600;
  font-size: var(--wxb-font-xs);
}

.inst-name {
  font-weight: 500;
  color: var(--wxb-text-primary);
}

.tab-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
</style>
