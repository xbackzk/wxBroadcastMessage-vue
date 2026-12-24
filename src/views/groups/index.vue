<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <el-select v-model="query.accountId" placeholder="全部账号" clearable class="wxb-field-sm" @change="load">
          <el-option v-for="a in accounts" :key="a.id" :label="a.label" :value="a.id" />
        </el-select>
        <el-input
          v-model="query.keyword"
          placeholder="群名 / 搜索名 / 备注"
          prefix-icon="Search"
          clearable
          class="wxb-field-md"
          @keyup.enter="load"
          @clear="load"
        />
        <el-button type="primary" icon="Search" @click="load">查询</el-button>
        <div class="spacer" />
        <el-button v-if="!readOnly" type="primary" icon="Plus" @click="openForm(null)">新增群</el-button>
      </template>

      <AppTable
        v-model:page="query.page"
        v-model:page-size="query.size"
        :data="rows"
        :loading="loading"
        :total="total"
        @page-change="load"
      >
        <el-table-column label="群名" min-width="180" align="center">
          <template #default="{ row }">
            <el-link type="primary" @click="openDetail(row)">{{ row.display_name }}</el-link>
            <span v-if="row.search_name" class="muted">（{{ row.search_name }}）</span>
          </template>
        </el-table-column>
        <el-table-column label="账号" min-width="130" align="center">
          <template #default="{ row }">{{ fmtText(row.account_label) }}</template>
        </el-table-column>
        <el-table-column label="所属部门" min-width="130" align="center">
          <template #default="{ row }">{{ row.dept_name || '—' }}</template>
        </el-table-column>
        <el-table-column label="环境" min-width="100" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :map="ENVIRONMENT" :code="row.environment" effect="plain" />
          </template>
        </el-table-column>
        <el-table-column label="机构（启用）" min-width="130" align="center">
          <template #default="{ row }">{{ row.link_count }}（{{ row.enabled_link_count }}）</template>
        </el-table-column>
        <el-table-column label="缺负责人" min-width="120" align="center">
          <template #default="{ row }">
            <span v-if="row.missing_contact_count > 0" class="danger-text">{{ row.missing_contact_count }} 个机构</span>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="唯一性" min-width="110" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <el-tooltip
              :content="
                row.ambiguity === 'SAME_NAME'
                  ? '存在同名群，未消歧前禁止启用'
                  : row.unique_verified_at
                    ? `已验证：${row.unique_verified_at}`
                    : '还没有验证过，建议点“验证群”'
              "
            >
              <StatusTag :text="ambiguityLabel(row)" :type="ambiguityType(row)" effect="plain" />
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="群级开关" min-width="110" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <el-tooltip :disabled="row.ambiguity !== 'SAME_NAME'" content="同名群未消歧，不能启用">
              <el-switch
                :model-value="row.enabled"
                :disabled="readOnly || row.ambiguity === 'SAME_NAME'"
                :loading="toggling[row.id]"
                @change="(value) => toggle(row, value)"
              />
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="最近成功发送" min-width="180" align="center">
          <template #default="{ row }">
            <span class="mono" :class="{ muted: !row.last_seen_ok_at }">{{ fmtTime(row.last_seen_ok_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" min-width="210" align="center" fixed="right" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button v-if="!readOnly" link type="success" :loading="verifying[row.id]" @click="verify(row)">验证群</el-button>
              <el-button v-if="!readOnly" link type="primary" @click="openForm(row)">编辑</el-button>
              <el-button v-if="!readOnly" link type="danger" @click="remove(row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </AppTable>
    </AppPageCard>

    <AppDialog
      v-model="dialog.visible"
      :title="form.id ? '编辑群' : '新增群'"
      size="md"
      :confirm-loading="saving"
      @confirm="submit"
      @closed="formRef?.clearValidate()"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="auto">
        <el-form-item label="所属账号" prop="account_id">
          <el-select v-model="form.account_id" style="width: 100%" placeholder="请选择所属账号">
            <el-option
              v-for="a in accounts"
              :key="a.id"
              :label="`${a.label}（${a.environment === 'prod' ? '生产' : '测试'}）`"
              :value="a.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="群名" prop="display_name">
          <el-input v-model="form.display_name" placeholder="必须和微信里显示的一模一样，含空格和表情" />
        </el-form-item>
        <el-form-item label="所属部门" prop="dept_id">
          <el-select v-model="form.dept_id" style="width: 100%" placeholder="请选择部门">
            <el-option v-for="dept in depts" :key="dept.dept_id" :label="dept.dept_name" :value="dept.dept_id" />
          </el-select>
        </el-form-item>
        <el-form-item label="搜索名">
          <el-input v-model="form.search_name" placeholder="可选；群名太长或难输入时填一个能唯一搜到的名字" />
        </el-form-item>
        <el-form-item label="群备注名">
          <el-input v-model="form.remark_name" placeholder="可选；本机可见的备注名，用来区分同名群" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="可选" />
        </el-form-item>
      </el-form>
    </AppDialog>

    <GroupDetailDialog
      v-model="detail.visible"
      :group-id="detail.groupId"
      :group-name="detail.groupName"
      @changed="load"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { allAccounts } from '@/api/account'
import { listGroups, createGroup, updateGroup, setGroupEnabled, verifyGroup, deleteGroup } from '@/api/group'
import { listDepts } from '@/api/rbac'
import { ENVIRONMENT } from '@/constants/labels'
import { fmtText, fmtTime } from '@/utils/format'
import { pollCommand } from '@/utils/command'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'
import GroupDetailDialog from '@/components/GroupDetailDialog.vue'

const readOnly = computed(() => !useUserStore().hasPermission('group:edit'))
const loading = ref(false)
const saving = ref(false)
const rows = ref([])
const total = ref(0)
const accounts = ref([])
const depts = ref([])
const query = reactive({ page: 1, size: 20, keyword: '', accountId: undefined })
const formRef = ref()
const dialog = reactive({ visible: false })
const detail = reactive({ visible: false, groupId: null, groupName: '' })
const form = reactive({ id: null, account_id: undefined, dept_id: 101, display_name: '', search_name: '', remark_name: '', remark: '' })
const rules = {
  account_id: [{ required: true, message: '请选择所属账号', trigger: 'change' }],
  dept_id: [{ required: true, message: '请选择所属部门', trigger: 'change' }],
  display_name: [
    { required: true, message: '请输入群名', trigger: 'blur' },
    {
      validator: (rule, value, callback) => {
        if (value !== value.trim()) callback(new Error('群名首尾不能有空格'))
        else callback()
      },
      trigger: 'blur'
    }
  ]
}
const toggling = reactive({})
const verifying = reactive({})

function ambiguityLabel(row) {
  if (row.ambiguity === 'SAME_NAME') return '同名群'
  return row.unique_verified_at ? '已验证' : '未验证'
}

function ambiguityType(row) {
  if (row.ambiguity === 'SAME_NAME') return 'danger'
  return row.unique_verified_at ? 'success' : 'info'
}

async function load() {
  loading.value = true
  try {
    const [page, deptRows] = await Promise.all([listGroups(query), listDepts()])
    rows.value = page.records
    total.value = page.total
    depts.value = deptRows || []
  } finally {
    loading.value = false
  }
}

function openDetail(row) {
  Object.assign(detail, { visible: true, groupId: row.id, groupName: row.display_name })
}

function openForm(row) {
  Object.assign(
    form,
    row
      ? { id: row.id, account_id: row.account_id, dept_id: row.dept_id || 101, display_name: row.display_name, search_name: row.search_name || '', remark_name: row.remark_name || '', remark: row.remark || '' }
      : { id: null, account_id: query.accountId, dept_id: useUserStore().userInfo?.dept_id || 101, display_name: '', search_name: '', remark_name: '', remark: '' }
  )
  dialog.visible = true
}

async function submit() {
  await formRef.value.validate()
  saving.value = true
  try {
    const { id, ...data } = form
    if (id) await updateGroup(id, data)
    else await createGroup(data)
    ElMessage.success('已保存')
    dialog.visible = false
    await load()
  } finally {
    saving.value = false
  }
}

/** 群级开关：关了就不进任何发送；打开时如果同名群没消歧，后端会直接拒掉 */
async function toggle(row, enabled) {
  toggling[row.id] = true
  try {
    await setGroupEnabled(row.id, enabled)
    row.enabled = enabled
    ElMessage.success(enabled ? '已启用' : '已停用')
  } finally {
    toggling[row.id] = false
  }
}

/** “验证群”是让手机去搜索并进一次群读标题，命令是异步的，这里拿着命令 id 轮询到出结果 */
async function verify(row) {
  verifying[row.id] = true
  let command
  try {
    command = await verifyGroup(row.id)
  } catch {
    verifying[row.id] = false
    return
  }
  const latest = await pollCommand(command.command_id, { maxAttempts: 45, intervalMs: 2000 })
  if (latest?.state === 'DONE') {
    ElMessage.success(`验证通过，进群后标题：${latest.result?.title}`)
  } else if (latest?.state === 'FAILED') {
    ElMessage.error(`验证未通过：${latest.result?.message || latest.result?.code || '设备代理返回失败'}`)
  }
  verifying[row.id] = false
  await load()
}

async function remove(row) {
  await ElMessageBox.confirm(`确定删除群「${row.display_name}」吗？群下的机构关系和负责人会一起删掉。`, '删除确认', { type: 'warning' })
  await deleteGroup(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(async () => {
  await load()
  accounts.value = await allAccounts()
})
</script>
