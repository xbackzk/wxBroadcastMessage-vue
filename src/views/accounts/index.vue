<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <el-input
          v-model="query.keyword"
          placeholder="搜索账号名称"
          prefix-icon="Search"
          clearable
          class="wxb-field-md"
          @keyup.enter="load"
          @clear="load"
        />
        <el-button type="primary" icon="Search" @click="load">查询</el-button>
        <div class="spacer" />
        <el-button v-if="!readOnly" type="primary" icon="Plus" @click="openForm(null)">新增账号</el-button>
      </template>

      <AppTable
        v-model:page="query.page"
        v-model:page-size="query.size"
        :data="rows"
        :loading="loading"
        :total="total"
        @page-change="load"
      >
        <el-table-column prop="label" label="账号名称" min-width="150" align="center" />
        <el-table-column label="环境" min-width="110" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :map="ENVIRONMENT" :code="row.environment" effect="plain" />
          </template>
        </el-table-column>
        <el-table-column label="微信号 / 昵称" min-width="150" align="center">
          <template #default="{ row }">
            <span :class="{ muted: !row.wechat_alias_masked }">{{ fmtText(row.wechat_alias_masked) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="130" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :map="ACCOUNT" :code="row.risk_state" dot />
          </template>
        </el-table-column>
        <el-table-column label="原因" min-width="160" align="center">
          <template #default="{ row }">
            <span :class="{ muted: !row.risk_reason }">{{ fmtText(row.risk_reason) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="pacing_profile_code" label="节奏档" min-width="150" align="center">
          <template #default="{ row }">
            <span class="mono">{{ fmtText(row.pacing_profile_code) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="150" align="center">
          <template #default="{ row }">
            <span :class="{ muted: !row.remark }">{{ fmtText(row.remark) }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="!readOnly" label="操作" min-width="180" align="center" fixed="right" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button link type="primary" @click="openForm(row)">编辑</el-button>
              <el-button v-if="row.risk_state !== 'PAUSED_RISK'" link type="warning" @click="openRisk(row)">
                {{ row.risk_state === 'ACTIVE' ? '停用' : '恢复' }}
              </el-button>
              <el-button v-else link type="success" @click="openRisk(row)">处理完了，恢复</el-button>
              <el-button link type="danger" @click="remove(row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </AppTable>
    </AppPageCard>

    <AppDialog
      v-model="dialog.visible"
      :title="form.id ? '编辑账号' : '新增账号'"
      size="md"
      :confirm-loading="saving"
      @confirm="submit"
      @closed="formRef?.clearValidate()"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="auto">
        <el-form-item label="账号名称" prop="label">
          <el-input v-model="form.label" placeholder="如 红米K90-主号" />
        </el-form-item>
        <el-form-item label="环境" prop="environment">
          <el-radio-group v-model="form.environment">
            <el-radio value="test">测试</el-radio>
            <el-radio value="prod">生产</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="微信号 / 昵称">
          <el-input v-model="form.wechat_alias_masked" placeholder="脱敏展示用，不保存密码" />
        </el-form-item>
        <el-form-item label="节奏档" prop="pacing_profile_code">
          <el-select v-model="form.pacing_profile_code" style="width: 100%">
            <el-option v-for="p in pacingProfiles" :key="p.code" :label="`${p.code} v${p.version}`" :value="p.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="可选" />
        </el-form-item>
      </el-form>
    </AppDialog>

    <AppDialog
      v-model="risk.visible"
      :title="riskTitle"
      size="sm"
      confirm-text="确定"
      :confirm-loading="saving"
      @confirm="submitRisk"
    >
      <div v-if="risk.target === 'ACTIVE' && risk.row?.risk_state !== 'PAUSED_RISK'">
        确定恢复账号「{{ risk.row?.label }}」吗？
      </div>
      <el-form v-else label-width="auto">
        <el-form-item v-if="risk.target !== 'ACTIVE'" label="原因" required>
          <el-input v-model="risk.reason" type="textarea" :rows="3" placeholder="请输入原因" />
        </el-form-item>
        <el-form-item v-if="risk.target === 'ACTIVE' && risk.row?.risk_state === 'PAUSED_RISK'" label="处理说明" required>
          <el-input v-model="risk.reason" type="textarea" :rows="3" placeholder="请输入处理说明" />
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { listAccounts, createAccount, updateAccount, changeRiskState, deleteAccount } from '@/api/account'
import { listPacingProfiles } from '@/api/pacing'
import { ACCOUNT, ENVIRONMENT } from '@/constants/labels'
import { fmtText } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const readOnly = computed(() => useUserStore().isReadOnly)
const loading = ref(false)
const saving = ref(false)
const rows = ref([])
const total = ref(0)
const pacingProfiles = ref([])
const query = reactive({ page: 1, size: 20, keyword: '' })
const formRef = ref()
const dialog = reactive({ visible: false })
const form = reactive({ id: null, label: '', environment: 'test', wechat_alias_masked: '', pacing_profile_code: 'human_standard', remark: '' })
const rules = {
  label: [{ required: true, message: '请输入账号名称', trigger: 'blur' }],
  environment: [{ required: true, message: '请选择环境', trigger: 'change' }],
  pacing_profile_code: [{ required: true, message: '请选择节奏档', trigger: 'change' }]
}
const risk = reactive({ visible: false, row: null, target: 'PAUSED_OPERATOR', reason: '' })
const riskTitle = computed(() => (risk.target === 'ACTIVE' ? '恢复账号' : '停用账号'))

async function load() {
  loading.value = true
  try {
    const page = await listAccounts(query)
    rows.value = page.records
    total.value = page.total
  } finally {
    loading.value = false
  }
}

function openForm(row) {
  Object.assign(
    form,
    row
      ? { id: row.id, label: row.label, environment: row.environment, wechat_alias_masked: row.wechat_alias_masked || '', pacing_profile_code: row.pacing_profile_code, remark: row.remark || '' }
      : { id: null, label: '', environment: 'test', wechat_alias_masked: '', pacing_profile_code: 'human_standard', remark: '' }
  )
  dialog.visible = true
}

async function submit() {
  await formRef.value.validate()
  saving.value = true
  try {
    const { id, ...data } = form
    if (id) await updateAccount(id, data)
    else await createAccount(data)
    ElMessage.success('已保存')
    dialog.visible = false
    await load()
  } finally {
    saving.value = false
  }
}

/** 暂停、停用、恢复都走同一个弹窗；风险暂停是系统写的，运营只能把它恢复成正常 */
function openRisk(row, target) {
  Object.assign(risk, { visible: true, row, target: target || (row.risk_state === 'ACTIVE' ? 'PAUSED_OPERATOR' : 'ACTIVE'), reason: '' })
}

async function submitRisk() {
  if (risk.target !== 'ACTIVE' && !risk.reason.trim()) {
    ElMessage.warning('请填写原因')
    return
  }
  saving.value = true
  try {
    await changeRiskState(risk.row.id, { risk_state: risk.target, reason: risk.reason })
    ElMessage.success('已更新')
    risk.visible = false
    await load()
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  await ElMessageBox.confirm(`确定删除账号「${row.label}」吗？下面还有群或设备的删不掉。`, '删除确认', { type: 'warning' })
  await deleteAccount(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(async () => {
  await load()
  pacingProfiles.value = await listPacingProfiles()
})
</script>
