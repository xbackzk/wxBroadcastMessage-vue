<template>
  <div class="page sql-config-page">
    <AppPageCard>
      <template #toolbar>
        <el-select
          v-model="activeTableId"
          filterable
          placeholder="选择业务表"
          :loading="loadingTables"
          class="wxb-field-md"
          @change="handleTableChange"
        >
          <el-option
            v-for="tbl in tableList"
            :key="tbl.id"
            :label="tbl.enabled !== '1' ? `${tbl.displayName}（已停用）` : tbl.displayName"
            :value="tbl.id"
          />
        </el-select>

        <el-input
          v-if="activeTable"
          v-model="columnKeyword"
          clearable
          prefix-icon="Search"
          placeholder="搜索字段名 / 物理列名"
          class="wxb-field-md"
          @input="handleFilterChange"
          @clear="handleFilterChange"
        />

        <el-select
          v-if="activeTable"
          v-model="levelFilter"
          clearable
          placeholder="全部权限"
          class="wxb-field-sm"
          @change="handleFilterChange"
        >
          <el-option
            v-for="opt in accessLevelOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>

        <span v-if="activeTable" class="summary-pill">
          {{ columnList.length }} 项 · 开放 {{ enabledColumnCount }}
        </span>

        <div class="spacer" />

        <el-button
          v-if="!readOnly && selectedRows.length > 0"
          type="primary"
          plain
          icon="EditPen"
          @click="openBatchEditDialog"
        >
          批量配置 ({{ selectedRows.length }})
        </el-button>
        <el-button
          v-if="activeTable && !readOnly"
          icon="Setting"
          @click="openTableDialog(activeTable)"
        >
          表设置
        </el-button>
        <el-button
          v-if="activeTable && !readOnly"
          icon="Refresh"
          :loading="syncing"
          @click="handleSyncColumns"
        >
          同步字段
        </el-button>
        <el-button
          v-if="activeTable"
          icon="Refresh"
          :loading="loadingColumns"
          @click="reloadActiveColumns"
        >
          刷新
        </el-button>
        <el-button v-if="!readOnly" type="primary" icon="Plus" @click="openTableDialog()">
          新增表
        </el-button>
      </template>

      <div v-if="!loadingTables && !activeTable" class="empty-wrap">
        <el-empty description="暂无可查业务表，点击右上角「新增表」接入需要开放给 AI 查询的业务表" :image-size="72" />
      </div>

      <AppTable
        v-else
        v-model:page="pageNum"
        v-model:page-size="pageSize"
        :data="pagedColumns"
        :loading="loadingTables || loadingColumns"
        :total="filteredColumns.length"
        :page-sizes="[10, 20, 50, 100]"
        row-key="id"
        empty-text="未找到匹配的字段，请调整搜索关键字或访问权限筛选条件"
        @selection-change="handleSelectionChange"
      >
        <el-table-column v-if="!readOnly" type="selection" width="48" align="center" />

        <el-table-column label="字段名称" min-width="150" align="center">
          <template #default="{ row }">
            <el-link v-if="!readOnly" type="primary" @click="openEditDialog(row)">
              {{ row.displayName || row.columnName }}
            </el-link>
            <span v-else class="field-title-plain">{{ row.displayName || row.columnName }}</span>
          </template>
        </el-table-column>

        <el-table-column label="物理列名" min-width="150" align="center">
          <template #default="{ row }">
            <span class="mono muted">{{ fmtText(row.columnName) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="访问权限" width="126" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag
              :text="getAccessMeta(row.accessLevel).label"
              :type="getAccessMeta(row.accessLevel).tagType"
              dot
            />
          </template>
        </el-table-column>

        <el-table-column label="脱敏方式" width="110" align="center">
          <template #default="{ row }">
            <span :class="{ muted: row.accessLevel !== '2' || !row.maskRule }">
              {{ row.accessLevel === '2' ? getMaskLabel(row.maskRule) : '—' }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="可见角色" min-width="156" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <span v-if="row.accessLevel === '0'" class="muted">—</span>
            <span v-else-if="!row.roleKeyList || row.roleKeyList.length === 0" class="muted">
              全部可用
            </span>
            <div v-else class="role-tag-group">
              <StatusTag
                v-for="roleName in formatRoleNames(row.roleKeyList)"
                :key="roleName"
                :text="roleName"
                type="primary"
                effect="plain"
              />
            </div>
          </template>
        </el-table-column>

        <el-table-column label="业务口径" min-width="170" align="center">
          <template #default="{ row }">
            <span :class="{ muted: !row.bizNote }">{{ fmtText(row.bizNote) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="字典枚举" min-width="145" align="center">
          <template #default="{ row }">
            <span :class="{ muted: !row.dictMapping }">{{ fmtText(row.dictMapping) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="更新时间" width="136" align="center">
          <template #default="{ row }">
            <span class="mono muted">{{ formatShortTime(row.updatedAt) }}</span>
          </template>
        </el-table-column>

        <el-table-column
          v-if="!readOnly"
          label="操作"
          width="136"
          fixed="right"
          align="center"
          :show-overflow-tooltip="false"
        >
          <template #default="{ row }">
            <div class="table-actions">
              <el-button link type="primary" @click="openEditDialog(row)">配置</el-button>
              <el-button
                v-if="row.accessLevel === '0'"
                link
                type="success"
                @click="toggleRowAccess(row, '1')"
              >
                开放
              </el-button>
              <el-button v-else link type="danger" @click="toggleRowAccess(row, '0')">
                禁用
              </el-button>
            </div>
          </template>
        </el-table-column>
      </AppTable>
    </AppPageCard>

    <!-- 新增/编辑通用业务表弹窗 -->
    <AppDialog
      v-model="tableDialog.visible"
      :title="tableDialog.form.id ? '表设置' : '新增可查业务表'"
      size="lg"
      confirm-text="确定"
      :confirm-loading="tableDialog.saving"
      @confirm="submitTableDialog"
    >
      <el-form :model="tableDialog.form" label-width="104px">
        <el-form-item label="数据库表" required>
          <el-select
            v-model="tableDialog.form.tableName"
            filterable
            allow-create
            default-first-option
            placeholder="搜索或选择数据库表"
            :disabled="Boolean(tableDialog.form.id)"
            :loading="tableDialog.loadingDbTables"
            style="width: 100%"
            @change="handleDbTablePicked"
          >
            <el-option
              v-for="dt in dbTables"
              :key="dt.tableName"
              :label="dt.tableComment ? `${dt.tableComment} (${dt.tableName})` : dt.tableName"
              :value="dt.tableName"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="业务名称" required>
          <el-input v-model="tableDialog.form.displayName" placeholder="如 销售合同、采购订单" />
        </el-form-item>

        <el-form-item label="行权限模式" required>
          <el-select v-model="tableDialog.form.rowScopeMode" style="width: 100%">
            <el-option
              v-for="opt in rowScopeOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </el-form-item>

        <el-form-item
          v-if="
            tableDialog.form.rowScopeMode === 'SELF_ONLY' ||
            tableDialog.form.rowScopeMode === 'DEPT_AND_SELF'
          "
          label="归属人字段"
          required
        >
          <el-select
            v-model="tableDialog.form.ownerColumnList"
            multiple
            filterable
            allow-create
            placeholder="选择用于判断当前本人的字段（可多选）"
            :loading="tableDialog.loadingCols"
            style="width: 100%"
          >
            <el-option
              v-for="c in tableDialog.currentTableCols"
              :key="c.columnName"
              :label="c.columnComment ? `${c.columnComment} (${c.columnName})` : c.columnName"
              :value="c.columnName"
            />
          </el-select>
          <div v-if="tableDialog.form.rowScopeMode === 'DEPT_AND_SELF'" class="mode-note">
            部门负责人规则确认前，暂按本人归属字段隔离；规则就绪后无需重新配表
          </div>
        </el-form-item>

        <template v-if="tableDialog.form.rowScopeMode === 'FOLLOW_PARENT'">
          <el-form-item label="关联主表" required>
            <el-select
              v-model="tableDialog.form.parentTableName"
              filterable
              placeholder="选择所从属的主表"
              style="width: 100%"
              @change="handleParentTablePicked"
            >
              <el-option
                v-for="pt in parentTableCandidates"
                :key="pt.tableName"
                :label="`${pt.displayName} (${pt.tableName})`"
                :value="pt.tableName"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="当前表外键" required>
            <el-select
              v-model="tableDialog.form.fkColumn"
              filterable
              allow-create
              placeholder="选择当前表用于关联主表的字段"
              :loading="tableDialog.loadingCols"
              style="width: 100%"
            >
              <el-option
                v-for="c in tableDialog.currentTableCols"
                :key="c.columnName"
                :label="c.columnComment ? `${c.columnComment} (${c.columnName})` : c.columnName"
                :value="c.columnName"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="主表关联键" required>
            <el-select
              v-model="tableDialog.form.parentPkColumn"
              filterable
              allow-create
              placeholder="选择主表对应被关联的主键字段"
              :loading="tableDialog.loadingParentCols"
              style="width: 100%"
            >
              <el-option
                v-for="c in tableDialog.parentTableCols"
                :key="c.columnName"
                :label="c.columnComment ? `${c.columnComment} (${c.columnName})` : c.columnName"
                :value="c.columnName"
              />
            </el-select>
          </el-form-item>
        </template>

        <el-form-item label="是否开放">
          <el-switch v-model="tableDialog.form.enabled" active-value="1" inactive-value="0" />
        </el-form-item>

        <el-form-item label="AI口径说明">
          <el-input
            v-model="tableDialog.form.bizDescription"
            type="textarea"
            :rows="3"
            placeholder="供 AI 理解表含义、主要金额口径或注意事项（页面列表不展示）"
          />
        </el-form-item>
      </el-form>
    </AppDialog>

    <!-- 单个 / 批量字段权限编辑弹窗 -->
    <AppDialog
      v-model="editDialog.visible"
      :title="editDialog.isBatch ? `批量配置字段权限（共 ${editDialog.targetIds.length} 项）` : '字段权限配置'"
      size="md"
      confirm-text="保存"
      :confirm-loading="editDialog.saving"
      @confirm="submitEditDialog"
    >
      <el-form :model="editDialog.form" label-width="96px">
        <el-form-item v-if="!editDialog.isBatch" label="字段名称" required>
          <el-input v-model="editDialog.form.displayName" placeholder="请输入中文名称" />
        </el-form-item>

        <el-form-item label="访问权限" required>
          <el-select v-model="editDialog.form.accessLevel" style="width: 100%">
            <el-option
              v-for="opt in accessLevelOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </el-form-item>

        <el-form-item v-if="editDialog.form.accessLevel !== '0'" label="可见角色">
          <el-select
            v-model="editDialog.form.roleKeyList"
            multiple
            clearable
            placeholder="留空表示有行权限的用户均可见"
            style="width: 100%"
          >
            <el-option
              v-for="r in roleList"
              :key="r.roleKey"
              :label="r.roleName"
              :value="r.roleKey"
            />
          </el-select>
        </el-form-item>

        <el-form-item v-if="editDialog.form.accessLevel === '2'" label="脱敏方式">
          <el-select
            v-model="editDialog.form.maskRule"
            clearable
            placeholder="请选择脱敏规则"
            style="width: 100%"
          >
            <el-option
              v-for="opt in maskRuleOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </el-form-item>

        <template v-if="!editDialog.isBatch && editDialog.form.accessLevel !== '0'">
          <el-form-item label="字典枚举">
            <el-input
              v-model="editDialog.form.dictMapping"
              placeholder="如 0=未发货,1=部分发货,2=全部发货"
            />
          </el-form-item>
          <el-form-item label="业务口径">
            <el-input
              v-model="editDialog.form.bizNote"
              type="textarea"
              :rows="3"
              placeholder="填写字段统计口径或特殊说明，帮助 AI 准确理解"
            />
          </el-form-item>
        </template>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { fmtText } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'
import { getAiDicts } from '@/api/ai/meta'
import {
  batchSavePolicyColumns,
  listDbTableColumns,
  listDbTables,
  listPolicyColumns,
  listPolicyRoles,
  listPolicyTables,
  savePolicyTable,
  syncPolicyColumns
} from '@/api/ai/sqlPolicy'

const DEFAULT_ACCESS_LEVELS = [
  { value: '1', label: '正常返回' },
  { value: '2', label: '脱敏返回' },
  { value: '3', label: '仅筛选/关联' },
  { value: '0', label: '彻底禁用' }
]

const DEFAULT_MASK_RULES = [
  { value: 'CONTACT_MASK', label: '联系方式' },
  { value: 'PHONE', label: '手机号' },
  { value: 'NAME', label: '姓名' },
  { value: 'KEEP_HEAD_TAIL', label: '首尾保留' }
]

const DEFAULT_ROW_SCOPES = [
  { value: 'SELF_ONLY', label: '仅自己可见（按归属人字段）' },
  { value: 'FOLLOW_PARENT', label: '随主表联动隔离（子表随主表权限）' },
  { value: 'DEPT_AND_SELF', label: '部门负责人看本部门（扩展预留）' },
  { value: 'ADMIN_ONLY', label: '仅管理员可查' },
  { value: 'PUBLIC', label: '全员公开可查（仅软删除过滤）' }
]

const ACCESS_TAG_MAP = {
  1: 'success',
  2: 'warning',
  3: 'primary',
  0: 'info'
}

const LEGACY_SCOPE_ALIAS = {
  SALE_ORDER: 'SELF_ONLY',
  SALE_ORDER_DETAIL: 'FOLLOW_PARENT',
  NONE: 'PUBLIC'
}

const COMMON_OWNER_CANDIDATES = [
  'salesperson_id',
  'operator_id',
  'user_id',
  'applicant_id',
  'creator_id',
  'create_by'
]

const readOnly = computed(() => useUserStore().isReadOnly)

const loadingTables = ref(false)
const loadingColumns = ref(false)
const syncing = ref(false)
const tableList = ref([])
const dbTables = ref([])
const activeTableId = ref(null)
const activeTable = ref(null)
const columnList = ref([])
const selectedRows = ref([])
const roleList = ref([])
const accessLevelOptions = ref(DEFAULT_ACCESS_LEVELS)
const maskRuleOptions = ref(DEFAULT_MASK_RULES)
const rowScopeOptions = ref(DEFAULT_ROW_SCOPES)
const columnKeyword = ref('')
const levelFilter = ref('')
const pageNum = ref(1)
const pageSize = ref(20)

const tableDialog = reactive({
  visible: false,
  saving: false,
  loadingDbTables: false,
  loadingCols: false,
  loadingParentCols: false,
  currentTableCols: [],
  parentTableCols: [],
  form: {
    id: null,
    tableName: '',
    displayName: '',
    rowScopeMode: 'SELF_ONLY',
    ownerColumnList: [],
    parentTableName: '',
    fkColumn: '',
    parentPkColumn: '',
    enabled: '1',
    bizDescription: ''
  }
})

const editDialog = reactive({
  visible: false,
  saving: false,
  isBatch: false,
  targetIds: [],
  form: {
    id: null,
    displayName: '',
    accessLevel: '1',
    roleKeyList: [],
    maskRule: '',
    dictMapping: '',
    bizNote: ''
  }
})

const enabledColumnCount = computed(() => columnList.value.filter((col) => col.accessLevel !== '0').length)

const parentTableCandidates = computed(() => {
  const currentName = tableDialog.form.tableName
  return tableList.value.filter((t) => t && t.tableName !== currentName)
})

const filteredColumns = computed(() => {
  const kw = (columnKeyword.value || '').trim().toLowerCase()
  return columnList.value.filter((col) => {
    if (levelFilter.value && col.accessLevel !== levelFilter.value) {
      return false
    }
    if (kw) {
      const name = (col.columnName || '').toLowerCase()
      const label = (col.displayName || '').toLowerCase()
      if (!name.includes(kw) && !label.includes(kw)) {
        return false
      }
    }
    return true
  })
})

const pagedColumns = computed(() => {
  const start = (pageNum.value - 1) * pageSize.value
  return filteredColumns.value.slice(start, start + pageSize.value)
})

const roleNameMap = computed(() => {
  const map = {}
  roleList.value.forEach((r) => {
    if (r && r.roleKey) {
      map[r.roleKey] = r.roleName
      map[String(r.roleKey).toLowerCase()] = r.roleName
    }
  })
  return map
})

onMounted(() => {
  initPage()
})

async function initPage() {
  await Promise.all([loadDicts(), loadTables(), loadRoles()])
}

async function loadDicts() {
  try {
    const [levelRes, maskRes, scopeRes] = await Promise.all([
      getAiDicts('aiSqlAccessLevel'),
      getAiDicts('aiSqlMaskRule'),
      getAiDicts('aiSqlRowScopeMode')
    ])
    if (Array.isArray(levelRes?.data) && levelRes.data.length > 0) {
      accessLevelOptions.value = levelRes.data.map((item) => ({
        value: String(item.dictValue),
        label: item.dictLabel
      }))
    }
    if (Array.isArray(maskRes?.data) && maskRes.data.length > 0) {
      maskRuleOptions.value = maskRes.data.map((item) => ({
        value: String(item.dictValue),
        label: item.dictLabel
      }))
    }
    if (Array.isArray(scopeRes?.data) && scopeRes.data.length > 0) {
      rowScopeOptions.value = scopeRes.data.map((item) => ({
        value: String(item.dictValue),
        label: item.dictLabel
      }))
    }
  } catch {
    // 字典接口未提供时保持内置默认选项
  }
}

async function loadRoles() {
  try {
    const res = await listPolicyRoles()
    roleList.value = res?.data || []
  } catch {
    roleList.value = []
  }
}

async function loadTables() {
  loadingTables.value = true
  try {
    const res = await listPolicyTables()
    tableList.value = res?.data || []
    if (!activeTable.value && tableList.value.length > 0) {
      await selectTable(tableList.value[0])
    } else if (activeTable.value) {
      const matched = tableList.value.find((t) => t.id === activeTable.value.id)
      if (matched) {
        activeTable.value = matched
        activeTableId.value = matched.id
      }
    }
  } catch {
    tableList.value = []
  } finally {
    loadingTables.value = false
  }
}

async function selectTable(tbl) {
  activeTable.value = tbl
  activeTableId.value = tbl ? tbl.id : null
  pageNum.value = 1
  selectedRows.value = []
  await reloadActiveColumns()
}

async function reloadActiveColumns() {
  if (!activeTable.value) return
  loadingColumns.value = true
  try {
    const res = await listPolicyColumns(activeTable.value.id)
    columnList.value = mapColumnRows(res?.data || [])
  } catch {
    columnList.value = []
  } finally {
    loadingColumns.value = false
  }
}

function handleTableChange(tableId) {
  const target = tableList.value.find((t) => t.id === tableId)
  if (target) selectTable(target)
}

async function handleSyncColumns() {
  if (!activeTable.value) return
  syncing.value = true
  try {
    const res = await syncPolicyColumns(activeTable.value.id)
    columnList.value = mapColumnRows(res?.data || [])
    ElMessage.success('字段同步完成，新增字段默认已设为彻底禁用')
  } finally {
    syncing.value = false
  }
}

function mapColumnRows(rows) {
  return rows.map((col) => ({
    ...col,
    roleKeyList: col.allowedRoles
      ? col.allowedRoles
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : []
  }))
}

function handleFilterChange() {
  pageNum.value = 1
}

function handleSelectionChange(rows) {
  selectedRows.value = rows || []
}

function openEditDialog(row) {
  editDialog.isBatch = false
  editDialog.targetIds = [row.id]
  editDialog.form = {
    id: row.id,
    displayName: row.displayName || row.columnName,
    accessLevel: row.accessLevel || '1',
    roleKeyList: (row.roleKeyList || []).slice(),
    maskRule: row.maskRule || '',
    dictMapping: row.dictMapping || '',
    bizNote: row.bizNote || ''
  }
  editDialog.visible = true
}

function openBatchEditDialog() {
  if (selectedRows.value.length === 0) return
  editDialog.isBatch = true
  editDialog.targetIds = selectedRows.value.map((r) => r.id)
  editDialog.form = {
    id: null,
    displayName: '',
    accessLevel: '1',
    roleKeyList: [],
    maskRule: '',
    dictMapping: '',
    bizNote: ''
  }
  editDialog.visible = true
}

async function submitEditDialog() {
  if (!activeTable.value) return
  editDialog.saving = true
  try {
    const form = editDialog.form
    const targetSet = new Set(editDialog.targetIds)
    const payloadCols = columnList.value
      .filter((col) => targetSet.has(col.id))
      .map((col) => ({
        id: col.id,
        tableId: col.tableId,
        tableName: col.tableName,
        columnName: col.columnName,
        displayName: editDialog.isBatch ? col.displayName : form.displayName,
        bizNote: editDialog.isBatch ? col.bizNote : form.accessLevel === '0' ? col.bizNote : form.bizNote,
        dictMapping:
          editDialog.isBatch ? col.dictMapping : form.accessLevel === '0' ? col.dictMapping : form.dictMapping,
        accessLevel: form.accessLevel,
        maskRule: form.accessLevel === '2' ? form.maskRule : '',
        allowedRoles: form.accessLevel === '0' ? '' : (form.roleKeyList || []).join(','),
        sortOrder: col.sortOrder
      }))

    await batchSavePolicyColumns({
      tableId: activeTable.value.id,
      columns: payloadCols
    })
    editDialog.visible = false
    ElMessage.success('权限已保存并即时生效')
    await reloadActiveColumns()
  } finally {
    editDialog.saving = false
  }
}

async function toggleRowAccess(row, targetLevel) {
  if (!activeTable.value) return
  await batchSavePolicyColumns({
    tableId: activeTable.value.id,
    columns: [
      {
        id: row.id,
        tableId: row.tableId,
        tableName: row.tableName,
        columnName: row.columnName,
        displayName: row.displayName,
        bizNote: row.bizNote,
        dictMapping: row.dictMapping,
        accessLevel: targetLevel,
        maskRule: targetLevel === '2' ? row.maskRule : '',
        allowedRoles: targetLevel === '0' ? '' : (row.roleKeyList || []).join(','),
        sortOrder: row.sortOrder
      }
    ]
  })
  row.accessLevel = targetLevel
  if (targetLevel === '0') {
    row.roleKeyList = []
    row.allowedRoles = ''
  }
  ElMessage.success(targetLevel === '0' ? '已禁用该字段' : '已开放该字段')
}

async function openTableDialog(tbl) {
  tableDialog.currentTableCols = []
  tableDialog.parentTableCols = []
  if (tbl) {
    const rawMode = (tbl.rowScopeMode || 'SELF_ONLY').toUpperCase()
    const normalizedMode = LEGACY_SCOPE_ALIAS[rawMode] || rawMode
    const ownerColsStr = tbl.ownerColumns || (rawMode === 'SALE_ORDER' ? 'salesperson_id,operator_id,create_by' : '')
    tableDialog.form = {
      id: tbl.id,
      tableName: tbl.tableName,
      displayName: tbl.displayName,
      rowScopeMode: normalizedMode,
      ownerColumnList: ownerColsStr
        ? ownerColsStr
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      parentTableName: tbl.parentTableName || (rawMode === 'SALE_ORDER_DETAIL' ? 'erp_sales_order' : ''),
      fkColumn: tbl.fkColumn || (rawMode === 'SALE_ORDER_DETAIL' ? 'order_id' : ''),
      parentPkColumn: tbl.parentPkColumn || (rawMode === 'SALE_ORDER_DETAIL' ? 'order_id' : ''),
      enabled: tbl.enabled || '1',
      bizDescription: tbl.bizDescription || ''
    }
    tableDialog.visible = true
    await loadDbTableColumnOptions(tbl.tableName, false)
    if (tableDialog.form.parentTableName) {
      await loadDbTableColumnOptions(tableDialog.form.parentTableName, true)
    }
  } else {
    tableDialog.form = {
      id: null,
      tableName: '',
      displayName: '',
      rowScopeMode: 'SELF_ONLY',
      ownerColumnList: [],
      parentTableName: '',
      fkColumn: '',
      parentPkColumn: '',
      enabled: '1',
      bizDescription: ''
    }
    tableDialog.visible = true
    if (dbTables.value.length === 0) {
      loadDatabaseTableList()
    }
  }
}

async function loadDatabaseTableList() {
  tableDialog.loadingDbTables = true
  try {
    const res = await listDbTables()
    dbTables.value = res?.data || []
  } catch {
    dbTables.value = []
  } finally {
    tableDialog.loadingDbTables = false
  }
}

async function handleDbTablePicked(tableName) {
  if (!tableName) return
  const matched = dbTables.value.find((t) => t.tableName === tableName)
  if (matched && matched.tableComment && !tableDialog.form.displayName) {
    tableDialog.form.displayName = matched.tableComment
  }
  await loadDbTableColumnOptions(tableName, false)
  if (!tableDialog.form.id && tableDialog.form.ownerColumnList.length === 0) {
    const available = tableDialog.currentTableCols.map((c) => c.columnName)
    tableDialog.form.ownerColumnList = COMMON_OWNER_CANDIDATES.filter((c) => available.includes(c))
  }
}

async function handleParentTablePicked(parentName) {
  if (!parentName) {
    tableDialog.parentTableCols = []
    return
  }
  await loadDbTableColumnOptions(parentName, true)
}

async function loadDbTableColumnOptions(tableName, isParent) {
  if (!tableName) return
  if (isParent) tableDialog.loadingParentCols = true
  else tableDialog.loadingCols = true
  try {
    const res = await listDbTableColumns(tableName)
    const cols = res?.data || []
    if (isParent) tableDialog.parentTableCols = cols
    else tableDialog.currentTableCols = cols
  } catch {
    if (isParent) tableDialog.parentTableCols = []
    else tableDialog.currentTableCols = []
  } finally {
    if (isParent) tableDialog.loadingParentCols = false
    else tableDialog.loadingCols = false
  }
}

async function submitTableDialog() {
  const f = tableDialog.form
  if (!f.tableName || !f.displayName) {
    ElMessage.warning('请填写物理表名和业务名称')
    return
  }
  tableDialog.saving = true
  try {
    const payload = {
      id: f.id,
      tableName: f.tableName,
      displayName: f.displayName,
      rowScopeMode: f.rowScopeMode,
      ownerColumns: (f.ownerColumnList || []).join(','),
      parentTableName: f.rowScopeMode === 'FOLLOW_PARENT' ? f.parentTableName : '',
      fkColumn: f.rowScopeMode === 'FOLLOW_PARENT' ? f.fkColumn : '',
      parentPkColumn: f.rowScopeMode === 'FOLLOW_PARENT' ? f.parentPkColumn : '',
      enabled: f.enabled,
      bizDescription: f.bizDescription
    }
    const res = await savePolicyTable(payload)
    tableDialog.visible = false
    ElMessage.success('表配置保存成功')
    await loadTables()
    if (res?.data) {
      await selectTable(res.data)
    }
  } finally {
    tableDialog.saving = false
  }
}

function getAccessMeta(level) {
  const found = accessLevelOptions.value.find((opt) => opt.value === String(level))
  return {
    label: found ? found.label : level || '—',
    tagType: ACCESS_TAG_MAP[String(level)] || 'info'
  }
}

function getMaskLabel(rule) {
  if (!rule) return '—'
  const found = maskRuleOptions.value.find((opt) => opt.value === rule)
  return found ? found.label : rule
}

function formatRoleNames(roleKeyList) {
  return roleKeyList.map((key) => roleNameMap.value[key] || roleNameMap.value[String(key).toLowerCase()] || key)
}

function formatShortTime(val) {
  if (!val) return '—'
  const str = String(val)
  return str.length >= 16 ? str.slice(5, 16) : str
}
</script>

<style scoped>
.summary-pill {
  display: inline-flex;
  align-items: center;
  padding: 5px 11px;
  border-radius: 999px;
  background: var(--wxb-primary-soft);
  border: 1px solid var(--wxb-primary-border);
  color: var(--wxb-primary);
  font-size: var(--wxb-font-xs);
  font-weight: 600;
  white-space: nowrap;
}

.empty-wrap {
  padding: 36px 20px;
  border: 1px dashed var(--wxb-border);
  border-radius: var(--wxb-radius-md);
  background: var(--wxb-bg-subtle);
}

.field-title-plain {
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.role-tag-group {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px;
}

.mode-note {
  margin-top: 5px;
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-muted);
  line-height: 1.45;
}
</style>
