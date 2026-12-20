<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <div class="spacer" />
        <el-button icon="Refresh" @click="load">刷新</el-button>
        <el-button v-if="!readOnly" type="primary" icon="Plus" @click="openForm(null)">新增设备</el-button>
      </template>

      <AppTable
        v-model:page="query.page"
        v-model:page-size="query.size"
        :data="rows"
        :loading="loading"
        :total="total"
        :show-sizes="false"
        @page-change="load"
      >
        <el-table-column label="设备" min-width="150" align="center">
          <template #default="{ row }">
            <div class="cell-inline">
              <span class="online-dot" :class="{ on: row.online }" />
              <span>{{ row.name }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="账号" min-width="130" align="center">
          <template #default="{ row }">{{ fmtText(row.account_label) }}</template>
        </el-table-column>
        <el-table-column label="界面适配档" min-width="190" align="center">
          <template #default="{ row }">
            <span class="mono">{{ fmtText(row.ui_profile_code) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="连接" min-width="170" align="center">
          <template #default="{ row }">
            {{ row.connection_mode }}<span v-if="row.adb_serial" class="muted mono"> · {{ row.adb_serial }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="110" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :text="deviceStatusLabel(row)" :type="statusType(row)" dot />
          </template>
        </el-table-column>
        <el-table-column label="手机 / 微信" min-width="220" align="center">
          <template #default="{ row }">
            {{ row.model || '—' }}<span v-if="row.android_version" class="muted"> · Android {{ row.android_version }}</span>
            <span class="muted mono"> · 微信 {{ row.wechat_version_name || '—' }}({{ row.wechat_version_code || '—' }}) · 代理 {{ row.agent_version || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="适配档匹配" min-width="120" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag v-if="row.capabilities_json?.profile_supported === undefined" text="未检测" type="info" effect="plain" />
            <StatusTag
              v-else
              :text="row.capabilities_json.profile_supported ? '匹配' : '不匹配'"
              :type="row.capabilities_json.profile_supported ? 'success' : 'danger'"
              effect="plain"
            />
          </template>
        </el-table-column>
        <el-table-column label="最后心跳" min-width="180" align="center">
          <template #default="{ row }">
            <span class="mono" :class="{ muted: !row.last_heartbeat_at }">{{ fmtTime(row.last_heartbeat_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="!readOnly" label="操作" min-width="230" align="center" fixed="right" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button link type="primary" @click="showToken(row)">令牌</el-button>
              <el-button link type="success" :loading="probing[row.id]" @click="probe(row)">测试连接</el-button>
              <el-button link type="primary" @click="openForm(row)">编辑</el-button>
              <el-button link type="danger" @click="remove(row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </AppTable>
    </AppPageCard>

    <AppDialog
      v-model="dialog.visible"
      :title="form.id ? '编辑设备' : '新增设备'"
      size="md"
      :confirm-loading="saving"
      @confirm="submit"
      @closed="formRef?.clearValidate()"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="auto">
        <el-form-item label="设备名" prop="name">
          <el-input v-model="form.name" placeholder="如 红米K90" />
        </el-form-item>
        <el-form-item label="绑定账号" prop="account_id">
          <el-select v-model="form.account_id" style="width: 100%" placeholder="一个账号只能绑一台">
            <el-option
              v-for="a in accounts"
              :key="a.id"
              :label="`${a.label}（${a.environment === 'prod' ? '生产' : '测试'}）`"
              :value="a.id"
              :disabled="boundAccounts.has(a.id) && form.account_id !== a.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="连接方式">
          <el-radio-group v-model="form.connection_mode">
            <el-radio value="USB">USB</el-radio>
            <el-radio value="WIFI_ADB">无线 ADB</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="ADB 序列号" prop="adb_serial">
          <el-input v-model="form.adb_serial" placeholder="adb devices 里显示的那一串" />
        </el-form-item>
        <el-form-item label="代理主机">
          <el-input v-model="form.host_name" placeholder="可选，运行设备代理的电脑名或 IP" />
        </el-form-item>
        <el-form-item label="界面适配档" prop="ui_profile_id">
          <el-select v-model="form.ui_profile_id" style="width: 100%" placeholder="请选择界面适配档">
            <el-option
              v-for="p in profiles"
              :key="p.id"
              :label="`${p.code}（${p.state === 'VERIFIED' ? '已验证' : p.state}）`"
              :value="p.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="收件目录">
          <el-input v-model="form.inbox_path" />
        </el-form-item>
      </el-form>
    </AppDialog>

    <AppDialog
      v-model="token.visible"
      title="设备令牌"
      size="lg"
      :show-footer="true"
      confirm-text="复制配置"
      cancel-text="关闭"
      @confirm="copySnippet"
    >
      <pre class="mono code-block">{{ token.snippet }}</pre>
    </AppDialog>

    <AppDialog v-model="probeResult.visible" title="连接测试结果" size="lg" :show-footer="false" :close-on-click-modal="true">
      <el-alert
        :type="probeResult.ok ? 'success' : 'error'"
        :closable="false"
        show-icon
        :title="probeResult.title"
        style="margin-bottom: 14px"
      />
      <KeyValueGrid :items="probeItems" />
    </AppDialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { listDevices, createDevice, updateDevice, deleteDevice, agentToken, probeDevice } from '@/api/device'
import { allAccounts } from '@/api/account'
import { listUiProfiles } from '@/api/uiProfile'
import { DEVICE_STATUS, label } from '@/constants/labels'
import { fmtText, fmtTime } from '@/utils/format'
import { pollCommand } from '@/utils/command'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'
import KeyValueGrid from '@/components/common/KeyValueGrid.vue'

const readOnly = computed(() => useUserStore().isReadOnly)
const loading = ref(false)
const saving = ref(false)
const rows = ref([])
const total = ref(0)
const accounts = ref([])
const profiles = ref([])
const query = reactive({ page: 1, size: 20 })
const formRef = ref()
const dialog = reactive({ visible: false })
const form = reactive({
  id: null,
  name: '',
  account_id: undefined,
  connection_mode: 'USB',
  adb_serial: '',
  host_name: '',
  ui_profile_id: undefined,
  inbox_path: '/sdcard/Download/WxBulk/inbox'
})
const rules = {
  name: [{ required: true, message: '请输入设备名', trigger: 'blur' }],
  account_id: [{ required: true, message: '请选择要绑定的账号', trigger: 'change' }],
  adb_serial: [{ required: true, message: '请输入 ADB 序列号', trigger: 'blur' }],
  ui_profile_id: [{ required: true, message: '请选择界面适配档', trigger: 'change' }]
}
const probing = reactive({})
const token = reactive({ visible: false, snippet: '' })
const probeResult = reactive({ visible: false, ok: false, title: '', findings: {} })

const findingLabels = {
  ok: '结论',
  message: '说明',
  adb_ok: 'adb 可用',
  bridge_enabled: '读取桥已启用',
  select_to_speak_enabled: '系统随选朗读已启用',
  tree_readable: '微信控件树可读',
  adb_ime_available: 'ADB Keyboard 可用',
  keyguard_showing: '锁屏中',
  stay_awake: 'USB 常亮',
  wechat_version_name: '微信版本',
  wechat_version_code: '微信 versionCode',
  model: '机型',
  android_version: 'Android',
  rom_version: '系统版本',
  screen_width: '屏幕宽',
  screen_height: '屏幕高',
  font_scale: '字体缩放',
  dark_mode: '深色模式',
  profile_supported: '适配档匹配'
}

const boundAccounts = computed(() => new Set(rows.value.filter((d) => d.account_id).map((d) => d.account_id)))
const probeItems = computed(() =>
  Object.entries(probeResult.findings).map(([key, value]) => ({
    key,
    label: findingLabels[key] || key,
    value: findingText(key, value),
    mono: true
  }))
)

function deviceStatusLabel(row) {
  return row.online ? label(DEVICE_STATUS, row.status) : '离线'
}

function statusType(row) {
  if (!row.online) return 'info'
  return { IDLE: 'success', BUSY: 'warning', PAUSED: 'warning', DISABLED: 'info' }[row.status] || 'info'
}

function findingText(key, value) {
  if (typeof value === 'boolean') return value ? '是' : '否'
  return value === null || value === undefined || value === '' ? '—' : String(value)
}

async function load() {
  loading.value = true
  try {
    const page = await listDevices(query)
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
      ? { id: row.id, name: row.name, account_id: row.account_id, connection_mode: row.connection_mode, adb_serial: row.adb_serial || '', host_name: row.host_name || '', ui_profile_id: row.ui_profile_id, inbox_path: row.inbox_path }
      : { id: null, name: '', account_id: undefined, connection_mode: 'USB', adb_serial: '', host_name: '', ui_profile_id: undefined, inbox_path: '/sdcard/Download/WxBulk/inbox' }
  )
  dialog.visible = true
}

async function submit() {
  await formRef.value.validate()
  saving.value = true
  try {
    const { id, ...data } = form
    if (id) await updateDevice(id, data)
    else await createDevice(data)
    ElMessage.success('已保存')
    dialog.visible = false
    await load()
  } finally {
    saving.value = false
  }
}

/** 顺手生成一段可以直接粘进 agent.toml 的配置，省得运营手抄 */
async function showToken(row) {
  const result = await agentToken(row.id)
  token.snippet = `[server]\nbase_url = "http://127.0.0.1:8080"\n\n[device]\nid = ${result.device_id}\ntoken = "${result.token}"\n\n[adb]\npath = "/Users/zhaoke/Library/Android/sdk/platform-tools/adb"\nserial = "${row.adb_serial || '<adb devices 里的序列号>'}"\n`
  token.visible = true
}

async function copySnippet() {
  try {
    await navigator.clipboard.writeText(token.snippet)
    ElMessage.success('配置已复制到剪贴板')
  } catch {
    ElMessage.warning('当前浏览器不支持自动复制，请手动复制')
  }
}

/** 测试连接是让设备代理跑一遍探针（adb、随选朗读、读取桥、输入法、锁屏），拿到命令 id 后轮询结果 */
async function probe(row) {
  probing[row.id] = true
  try {
    const command = await probeDevice(row.id)
    const latest = await pollCommand(command.id, { maxAttempts: 30, intervalMs: 2000 })
    if (latest) {
      const findings = latest.result || {}
      Object.assign(probeResult, {
        visible: true,
        ok: latest.state === 'DONE' && findings.ok !== false,
        title: latest.state === 'FAILED' ? findings.message || '设备代理执行探针失败' : findings.ok === false ? '探针跑完了，但有不满足的条件' : '探针全部通过',
        findings
      })
    }
  } finally {
    probing[row.id] = false
    await load()
  }
}

async function remove(row) {
  await ElMessageBox.confirm(`确定删除设备「${row.name}」吗？`, '删除确认', { type: 'warning' })
  await deleteDevice(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(async () => {
  await load()
  accounts.value = await allAccounts()
  profiles.value = await listUiProfiles()
})
</script>

<style scoped>
.online-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #cbd5e1;
  flex-shrink: 0;
}

.online-dot.on {
  background: var(--el-color-success);
  box-shadow: 0 0 0 3px rgba(18, 183, 106, 0.16);
}
</style>
