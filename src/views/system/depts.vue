<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <el-input
          v-model="keyword"
          placeholder="搜索部门名称 / 负责人"
          prefix-icon="Search"
          clearable
          class="wxb-field-md"
        />

        <el-button v-if="treeData.maxDepth > 1" plain @click="toggleExpandAll">
          {{ allExpanded ? '全部收起' : '全部展开' }}
        </el-button>

        <div class="spacer" />

        <span v-if="treeData.totalCount > 0" class="dept-summary muted">
          共 {{ treeData.totalCount }} 个部门 · {{ treeData.maxDepth }} 级
        </span>

        <div class="mode-switch" role="tablist" aria-label="视图切换">
          <button
            type="button"
            role="tab"
            class="mode-btn"
            :class="{ 'is-active': viewMode === 'table' }"
            :aria-selected="viewMode === 'table'"
            @click="viewMode = 'table'"
          >
            列表
          </button>
          <button
            type="button"
            role="tab"
            class="mode-btn"
            :class="{ 'is-active': viewMode === 'chart' }"
            :aria-selected="viewMode === 'chart'"
            @click="viewMode = 'chart'"
          >
            架构图
          </button>
        </div>

        <el-button type="primary" icon="Plus" @click="openForm()">新增部门</el-button>
      </template>

      <!-- 默认视图：简洁左对齐带层级连线的部门列表 -->
      <el-table
        v-if="viewMode === 'table'"
        v-loading="loading"
        :data="tableRows"
        row-key="dept_id"
        border
        class="dept-tree-table"
      >
        <el-table-column
          label="部门名称"
          min-width="280"
          class-name="col-tree-name"
          label-class-name="col-tree-name"
        >
          <template #default="{ row }">
            <div
              class="tree-cell"
              :class="{
                'is-dimmed': row._isFilterActive && !row._matched,
                'is-disabled': row.status !== '0'
              }"
            >
              <span
                v-for="(hasNext, gIdx) in row.ancestorGuides"
                :key="gIdx"
                class="guide-slot"
                :class="{ 'has-rail': hasNext }"
              />
              <span
                v-if="row.level >= 2"
                class="branch-slot"
                :class="row.isLast ? 'is-last' : 'is-mid'"
              />

              <button
                v-if="row.hasChildren"
                type="button"
                class="expand-btn"
                :class="{ 'is-expanded': row.isExpanded }"
                @click="toggleExpand(row.dept_id)"
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M6 3.5L10.5 8L6 12.5" />
                </svg>
              </button>
              <span v-else class="leaf-gap" />

              <span
                class="dept-icon"
                :class="
                  row.status !== '0'
                    ? 'tone-off'
                    : row.level === 1
                      ? 'tone-root'
                      : row.hasChildren
                        ? 'tone-branch'
                        : 'tone-leaf'
                "
              >
                <el-icon v-if="row.level === 1" :size="14"><OfficeBuilding /></el-icon>
                <el-icon v-else-if="row.hasChildren" :size="13"><FolderOpened /></el-icon>
                <span v-else class="leaf-dot" />
              </span>

              <span class="dept-name" :class="{ 'is-root': row.level === 1 }" :title="row.dept_name">
                <template v-for="(seg, idx) in highlightSegments(row.dept_name, keyword)" :key="idx">
                  <mark v-if="seg.hit" class="match-mark">{{ seg.text }}</mark>
                  <template v-else>{{ seg.text }}</template>
                </template>
              </span>

              <span v-if="row.directChildCount > 0" class="child-tag">
                {{ row.directChildCount }} 下级
              </span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="部门 ID" width="100" align="center">
          <template #default="{ row }">
            <span class="mono muted">#{{ row.dept_id }}</span>
          </template>
        </el-table-column>

        <el-table-column label="负责人" min-width="120" align="center">
          <template #default="{ row }">
            <span :class="{ muted: !row.leader }">{{ row.leader || '—' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="用户数" width="120" align="center">
          <template #default="{ row }">
            <span class="metric-cell">
              <span>{{ row.user_count }}</span>
              <span v-if="row.hasChildren && row.totalUserCount !== row.user_count" class="rollup-hint">
                共{{ row.totalUserCount }}
              </span>
            </span>
          </template>
        </el-table-column>

        <el-table-column label="群数量" width="120" align="center">
          <template #default="{ row }">
            <span class="metric-cell">
              <span>{{ row.group_count }}</span>
              <span v-if="row.hasChildren && row.totalGroupCount !== row.group_count" class="rollup-hint">
                共{{ row.totalGroupCount }}
              </span>
            </span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="100" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag
              :text="row.status === '0' ? '正常' : '停用'"
              :type="row.status === '0' ? 'success' : 'info'"
              dot
            />
          </template>
        </el-table-column>

        <el-table-column label="操作" width="200" fixed="right" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button link type="primary" @click="openForm(row)">编辑</el-button>
              <el-button link type="success" @click="openForm(null, row.dept_id)">新增下级</el-button>
              <el-button v-if="row.dept_id !== 100" link type="danger" @click="remove(row)">删除</el-button>
            </div>
          </template>
        </el-table-column>

        <template #empty>
          <el-empty :description="keyword.trim() ? '没有匹配的部门' : '暂无部门数据'" :image-size="68" />
        </template>
      </el-table>

      <!-- 可选视图：极简组织架构图 -->
      <div v-else v-loading="loading" class="chart-wrap">
        <div v-if="filteredTree.roots.length > 0" class="chart-stage">
          <DeptOrgNode
            v-for="(root, idx) in filteredTree.roots"
            :key="root.dept_id"
            :node="root"
            :index="idx"
            :sibling-count="filteredTree.roots.length"
            :expanded-ids="effectiveExpandedIds"
            :keyword="keyword"
            @toggle="toggleExpand"
            @add-child="openForm(null, $event.dept_id)"
            @edit="openForm($event)"
            @delete="remove($event)"
          />
        </div>
        <el-empty v-else :description="keyword.trim() ? '没有匹配的部门' : '暂无部门数据'" :image-size="68" />
      </div>
    </AppPageCard>

    <AppDialog
      v-model="formVisible"
      :title="form.id ? '编辑部门' : form.parent_id ? '新增下级部门' : '新增部门'"
      size="sm"
      :confirm-loading="saving"
      @confirm="save"
      @closed="formRef?.clearValidate()"
    >
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="auto">
        <el-form-item label="部门名称" prop="dept_name">
          <el-input v-model="form.dept_name" placeholder="请输入部门名称" maxlength="50" />
        </el-form-item>
        <el-form-item label="上级部门">
          <el-tree-select
            v-model="form.parent_id"
            :data="parentSelectOptions"
            :props="{ label: 'label', children: 'children', value: 'value', disabled: 'disabled' }"
            node-key="value"
            check-strictly
            default-expand-all
            filterable
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.order_num" :min="0" :max="9999" />
        </el-form-item>
        <el-form-item label="负责人">
          <el-input v-model="form.leader" placeholder="可选" clearable />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.enabled" active-text="正常" inactive-text="停用" />
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { listDepts, createDept, updateDept, deleteDept } from '@/api/rbac'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'
import DeptOrgNode from './components/DeptOrgNode.vue'
import {
  buildDeptTree,
  buildParentSelectTree,
  collectSubtreeIds,
  filterDeptTree,
  flattenVisibleTree,
  highlightSegments
} from './deptTreeUtils'

const loading = ref(false)
const saving = ref(false)
const flat = ref([])
const viewMode = ref('table')
const keyword = ref('')
const expandedIds = ref(new Set())

const formRef = ref()
const formVisible = ref(false)
const form = reactive({
  id: null,
  dept_name: '',
  parent_id: 0,
  order_num: 0,
  leader: '',
  enabled: true
})

const formRules = {
  dept_name: [
    { required: true, message: '请填写部门名称', trigger: 'blur' },
    {
      validator: (rule, value, callback) => {
        if (!value || !value.trim()) callback(new Error('部门名称不能为空'))
        else callback()
      },
      trigger: 'blur'
    }
  ]
}

const treeData = computed(() => buildDeptTree(flat.value))
const filteredTree = computed(() => filterDeptTree(treeData.value.roots, keyword.value))

const allParentIds = computed(() => {
  const ids = []
  for (const node of treeData.value.byId.values()) {
    if (node.children.length > 0) ids.push(node.dept_id)
  }
  return ids
})

const allExpanded = computed(
  () => allParentIds.value.length > 0 && allParentIds.value.every((id) => expandedIds.value.has(id))
)

const effectiveExpandedIds = computed(() => {
  if (!filteredTree.value.hasFilter) return expandedIds.value
  const merged = new Set(expandedIds.value)
  for (const id of filteredTree.value.expandIds) merged.add(id)
  return merged
})

const tableRows = computed(() => flattenVisibleTree(filteredTree.value.roots, effectiveExpandedIds.value))

const parentSelectOptions = computed(() => {
  const editingNode = form.id ? treeData.value.byId.get(form.id) : null
  const disabledIds = editingNode ? collectSubtreeIds(editingNode) : new Set()
  return buildParentSelectTree(treeData.value.roots, disabledIds)
})

function toggleExpand(deptId) {
  const next = new Set(expandedIds.value)
  if (next.has(deptId)) next.delete(deptId)
  else next.add(deptId)
  expandedIds.value = next
}

function toggleExpandAll() {
  expandedIds.value = allExpanded.value ? new Set() : new Set(allParentIds.value)
}

async function load() {
  loading.value = true
  try {
    const isInitial = flat.value.length === 0
    flat.value = (await listDepts()) || []
    if (isInitial) {
      expandedIds.value = new Set(allParentIds.value)
    } else {
      const next = new Set()
      for (const id of expandedIds.value) {
        if (treeData.value.byId.has(id)) next.add(id)
      }
      expandedIds.value = next
    }
  } finally {
    loading.value = false
  }
}

function openForm(row, parentId) {
  Object.assign(form, {
    id: row?.dept_id || null,
    dept_name: row?.dept_name || '',
    parent_id: row ? Number(row.parent_id ?? 0) : Number(parentId ?? 0),
    order_num: row ? Number(row.order_num ?? 0) : 0,
    leader: row?.leader || '',
    enabled: row ? String(row.status) === '0' : true
  })
  formVisible.value = true
}

async function save() {
  await formRef.value?.validate()
  saving.value = true
  try {
    const payload = {
      dept_name: form.dept_name.trim(),
      parent_id: Number(form.parent_id ?? 0),
      order_num: Number(form.order_num ?? 0),
      leader: form.leader.trim(),
      status: form.enabled ? '0' : '1'
    }
    if (form.id) await updateDept(form.id, payload)
    else await createDept(payload)
    ElMessage.success('部门已保存')
    formVisible.value = false
    if (payload.parent_id) {
      const next = new Set(expandedIds.value)
      next.add(payload.parent_id)
      expandedIds.value = next
    }
    await load()
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  const tip =
    row.descendantCount > 0
      ? `部门「${row.dept_name}」下还有 ${row.descendantCount} 个下级部门，确定继续删除吗？`
      : `确定删除部门「${row.dept_name}」吗？`
  await ElMessageBox.confirm(tip, '删除确认', { type: 'warning' })
  await deleteDept(row.dept_id)
  ElMessage.success('部门已删除')
  await load()
}

onMounted(load)
</script>

<style scoped>
.dept-summary {
  font-size: var(--wxb-font-xs);
  white-space: nowrap;
}

.mode-switch {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 8px;
  background: #eff4fc;
  border: 1px solid var(--wxb-border-light);
}

.mode-btn {
  border: none;
  background: transparent;
  padding: 5px 12px;
  border-radius: 6px;
  font-size: var(--wxb-font-xs);
  font-weight: 500;
  color: var(--wxb-text-secondary);
  cursor: pointer;
  transition: all 0.15s ease;
}

.mode-btn:hover {
  color: var(--wxb-text-primary);
}

.mode-btn.is-active {
  background: #ffffff;
  color: var(--wxb-primary);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(29, 99, 237, 0.12);
}

/* 覆盖全局表格居中，仅部门名称列严格左对齐 */
.dept-tree-table :deep(th.col-tree-name),
.dept-tree-table :deep(td.col-tree-name),
.dept-tree-table :deep(th.col-tree-name .cell),
.dept-tree-table :deep(td.col-tree-name .cell) {
  text-align: left !important;
}

.dept-tree-table :deep(td.el-table__cell) {
  padding-top: 0 !important;
  padding-bottom: 0 !important;
  height: 50px;
}

.dept-tree-table :deep(td.col-tree-name .cell) {
  padding-left: 16px;
  padding-right: 12px;
}

.tree-cell {
  display: flex;
  align-items: center;
  height: 50px;
  min-width: 0;
}

.tree-cell.is-dimmed {
  opacity: 0.52;
}

.tree-cell.is-disabled .dept-name {
  color: var(--wxb-text-muted);
}

.guide-slot,
.branch-slot {
  position: relative;
  width: 24px;
  height: 100%;
  flex-shrink: 0;
}

.guide-slot.has-rail::before {
  content: '';
  position: absolute;
  left: 10px;
  top: 0;
  bottom: 0;
  width: 1.5px;
  background: #d2e0f3;
}

.branch-slot.is-mid::before {
  content: '';
  position: absolute;
  left: 10px;
  top: 0;
  bottom: 0;
  width: 1.5px;
  background: #d2e0f3;
}

.branch-slot.is-mid::after {
  content: '';
  position: absolute;
  left: 10px;
  top: 50%;
  width: 12px;
  height: 1.5px;
  background: #d2e0f3;
}

.branch-slot.is-last::before {
  content: '';
  position: absolute;
  left: 10px;
  top: 0;
  height: calc(50% + 1px);
  width: 12px;
  border-left: 1.5px solid #d2e0f3;
  border-bottom: 1.5px solid #d2e0f3;
  border-bottom-left-radius: 6px;
}

.expand-btn {
  width: 20px;
  height: 20px;
  padding: 0;
  margin-right: 7px;
  border: 1px solid #dce6f5;
  border-radius: 5px;
  background: #ffffff;
  color: var(--wxb-text-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.expand-btn:hover {
  border-color: var(--wxb-primary);
  color: var(--wxb-primary);
  background: var(--wxb-primary-soft);
}

.expand-btn svg {
  transition: transform 0.16s ease;
}

.expand-btn.is-expanded svg {
  transform: rotate(90deg);
}

.leaf-gap {
  width: 20px;
  margin-right: 7px;
  flex-shrink: 0;
}

.dept-icon {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  margin-right: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.dept-icon.tone-root {
  background: var(--wxb-primary);
  color: #ffffff;
}

.dept-icon.tone-branch {
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
}

.dept-icon.tone-leaf {
  background: #f1f6fe;
}

.dept-icon.tone-off {
  background: #f1f5f9;
  color: #94a3b8;
}

.leaf-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #6ea0f7;
}

.dept-name {
  font-size: var(--wxb-font-sm);
  font-weight: 500;
  color: var(--wxb-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dept-name.is-root {
  font-weight: 600;
}

.match-mark {
  background: #fef08a;
  color: #854d0e;
  border-radius: 3px;
  padding: 0 2px;
}

.child-tag {
  margin-left: 8px;
  font-size: 11px;
  line-height: 1;
  padding: 3px 7px;
  border-radius: 999px;
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
  flex-shrink: 0;
}

.metric-cell {
  display: inline-flex;
  align-items: baseline;
  justify-content: center;
  gap: 5px;
  font-variant-numeric: tabular-nums;
}

.rollup-hint {
  font-size: 11px;
  color: var(--wxb-primary);
}

/* 极简架构图画布 */
.chart-wrap {
  min-height: 360px;
  padding: 28px 20px 36px;
  border-radius: var(--wxb-radius-md);
  border: 1px solid var(--wxb-border-light);
  background: #fafcff;
  overflow-x: auto;
}

.chart-stage {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  gap: 28px;
  width: max-content;
  min-width: 100%;
  margin: 0 auto;
}

@media (max-width: 768px) {
  .dept-summary {
    display: none;
  }
}
</style>
