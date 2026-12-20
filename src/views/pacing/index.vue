<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <div class="spacer" />
        <el-button v-if="!readOnly" type="primary" icon="Plus" @click="openForm(null)">新建版本</el-button>
      </template>

      <AppTable :data="rows" :loading="loading">
        <el-table-column label="编码" min-width="150" align="center">
          <template #default="{ row }">
            <span class="mono">{{ fmtText(row.code) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="版本" min-width="90" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :text="`v${row.version}`" type="primary" effect="plain" />
          </template>
        </el-table-column>
        <el-table-column label="文字 → 文件" min-width="180" align="center">
          <template #default="{ row }">{{ waitSummary(row.params_json.text_to_file) }}</template>
        </el-table-column>
        <el-table-column label="机构 → 机构" min-width="180" align="center">
          <template #default="{ row }">{{ waitSummary(row.params_json.pair_to_pair) }}</template>
        </el-table-column>
        <el-table-column label="群 → 群" min-width="180" align="center">
          <template #default="{ row }">{{ waitSummary(row.params_json.group_to_group) }}</template>
        </el-table-column>
        <el-table-column label="长休息" min-width="210" align="center">
          <template #default="{ row }">
            每 {{ row.params_json.long_break.every_min_visits }}–{{ row.params_json.long_break.every_max_visits }} 个群，休
            {{ row.params_json.long_break.min_ms / 1000 }}–{{ row.params_json.long_break.max_ms / 1000 }} 秒
          </template>
        </el-table-column>
        <el-table-column label="重试退避" min-width="170" align="center">
          <template #default="{ row }">
            <span class="mono">{{ row.params_json.retry_backoff_ms.map((ms) => ms / 1000 + 's').join(' / ') }}</span>
          </template>
        </el-table-column>
        <el-table-column label="默认" min-width="100" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag v-if="row.is_default" text="默认" type="success" dot />
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="启用" min-width="100" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :text="row.enabled ? '是' : '否'" :type="row.enabled ? 'success' : 'info'" effect="plain" />
          </template>
        </el-table-column>
        <el-table-column v-if="!readOnly" label="操作" min-width="180" align="center" fixed="right" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button link type="primary" @click="openForm(row)">编辑</el-button>
              <el-button v-if="!row.is_default" link type="success" @click="makeDefault(row)">设为默认</el-button>
              <el-button v-if="!row.is_default" link type="danger" @click="remove(row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </AppTable>
    </AppPageCard>

    <AppDialog
      v-model="dialog.visible"
      :title="form.id ? '编辑节奏档' : '新建节奏档版本'"
      size="lg"
      :confirm-loading="saving"
      @confirm="submit"
      @closed="formRef?.clearValidate()"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="auto">
        <div class="form-grid-2">
          <el-form-item label="编码" prop="code">
            <el-input v-model="form.code" :disabled="Boolean(form.id)" />
          </el-form-item>
          <el-form-item v-if="!form.id" label="版本号">
            <el-input-number v-model="form.version" :min="1" placeholder="留空自动排" style="width: 100%" />
          </el-form-item>
        </div>

        <div class="section-box">
          <div class="section-box-title">三个等待点（秒）</div>
          <el-form-item v-for="point in points" :key="point.key" :label="point.label">
            <div class="wait-grid">
              <el-form-item label="均值" label-width="58px" :prop="`${point.key}.mean`" :rules="secondRules">
                <el-input-number v-model="form[point.key].mean" :min="0" :step="1" :controls="false" style="width: 100%" />
              </el-form-item>
              <el-form-item label="下限" label-width="58px" :prop="`${point.key}.min`" :rules="secondRules">
                <el-input-number v-model="form[point.key].min" :min="0" :step="1" :controls="false" style="width: 100%" />
              </el-form-item>
              <el-form-item label="上限" label-width="58px" :prop="`${point.key}.max`" :rules="secondRules">
                <el-input-number v-model="form[point.key].max" :min="0" :step="1" :controls="false" style="width: 100%" />
              </el-form-item>
            </div>
          </el-form-item>
        </div>

        <div class="section-box">
          <div class="section-box-title">长休息策略</div>
          <el-form-item label="触发（第几个群）">
            <div class="wait-grid-2">
              <el-form-item label="最早" label-width="58px" prop="break_min_visits" :rules="countRules">
                <el-input-number v-model="form.break_min_visits" :min="1" :controls="false" style="width: 100%" />
              </el-form-item>
              <el-form-item label="最晚" label-width="58px" prop="break_max_visits" :rules="countRules">
                <el-input-number v-model="form.break_max_visits" :min="1" :controls="false" style="width: 100%" />
              </el-form-item>
            </div>
          </el-form-item>
          <el-form-item label="时长（秒）" style="margin-bottom: 0">
            <div class="wait-grid-2">
              <el-form-item label="最短" label-width="58px" prop="break_min_sec" :rules="secondRules">
                <el-input-number v-model="form.break_min_sec" :min="1" :controls="false" style="width: 100%" />
              </el-form-item>
              <el-form-item label="最长" label-width="58px" prop="break_max_sec" :rules="secondRules">
                <el-input-number v-model="form.break_max_sec" :min="1" :controls="false" style="width: 100%" />
              </el-form-item>
            </div>
          </el-form-item>
        </div>

        <el-form-item label="重试退避（秒）">
          <el-input v-model="form.backoff" placeholder="用逗号隔开，如 30, 120, 600" />
        </el-form-item>
        <div class="form-grid-2">
          <el-form-item label="设为默认">
            <el-switch v-model="form.is_default" />
          </el-form-item>
          <el-form-item label="启用">
            <el-switch v-model="form.enabled" />
          </el-form-item>
        </div>
        <el-form-item label="备注">
          <el-input v-model="form.remark" placeholder="可选" />
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { listPacingProfiles, createPacingProfile, updatePacingProfile, setDefaultPacingProfile, deletePacingProfile } from '@/api/pacing'
import { fmtText, waitSummary } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const readOnly = computed(() => useUserStore().isReadOnly)
const loading = ref(false)
const saving = ref(false)
const rows = ref([])
const formRef = ref()
const dialog = reactive({ visible: false })
const points = [
  { key: 'text_to_file', label: '文字 → 文件' },
  { key: 'pair_to_pair', label: '机构 → 机构' },
  { key: 'group_to_group', label: '群 → 群' }
]
const blank = () => ({
  id: null,
  code: '',
  version: undefined,
  text_to_file: { mean: 5, min: 3, max: 10 },
  pair_to_pair: { mean: 18, min: 10, max: 35 },
  group_to_group: { mean: 28, min: 15, max: 60 },
  break_min_visits: 12,
  break_max_visits: 25,
  break_min_sec: 90,
  break_max_sec: 240,
  backoff: '30, 120, 600',
  is_default: false,
  enabled: true,
  remark: ''
})
const form = reactive(blank())
const rules = { code: [{ required: true, message: '请输入编码', trigger: 'blur' }] }
const secondRules = [{ required: true, message: '必填', trigger: 'blur' }]
const countRules = [{ required: true, message: '必填', trigger: 'blur' }]

async function load() {
  loading.value = true
  try {
    rows.value = await listPacingProfiles()
  } finally {
    loading.value = false
  }
}

/** 库里存的是毫秒，页面上按秒填，打开和保存时各换算一次 */
function openForm(row) {
  Object.assign(form, blank())
  if (row) {
    const p = row.params_json
    Object.assign(form, {
      id: row.id,
      code: row.code,
      version: row.version,
      text_to_file: fromMs(p.text_to_file),
      pair_to_pair: fromMs(p.pair_to_pair),
      group_to_group: fromMs(p.group_to_group),
      break_min_visits: p.long_break.every_min_visits,
      break_max_visits: p.long_break.every_max_visits,
      break_min_sec: p.long_break.min_ms / 1000,
      break_max_sec: p.long_break.max_ms / 1000,
      backoff: p.retry_backoff_ms.map((ms) => ms / 1000).join(', '),
      is_default: row.is_default,
      enabled: row.enabled,
      remark: row.remark || ''
    })
  }
  dialog.visible = true
}

function fromMs(spec) {
  return { mean: spec.mean_ms / 1000, min: spec.min_ms / 1000, max: spec.max_ms / 1000 }
}

function toMs(spec) {
  return { dist: 'lognormal', mean_ms: Math.round(spec.mean * 1000), min_ms: Math.round(spec.min * 1000), max_ms: Math.round(spec.max * 1000) }
}

async function submit() {
  await formRef.value.validate()
  const backoff = String(form.backoff)
    .split(/[,，\s]+/)
    .filter(Boolean)
    .map(Number)
  if (backoff.some((n) => !Number.isFinite(n) || n <= 0)) {
    ElMessage.warning('重试退避要填正数，用逗号隔开')
    return
  }
  saving.value = true
  try {
    const params_json = {
      text_to_file: toMs(form.text_to_file),
      pair_to_pair: toMs(form.pair_to_pair),
      group_to_group: toMs(form.group_to_group),
      long_break: {
        every_min_visits: form.break_min_visits,
        every_max_visits: form.break_max_visits,
        min_ms: form.break_min_sec * 1000,
        max_ms: form.break_max_sec * 1000
      },
      retry_backoff_ms: backoff.map((n) => n * 1000)
    }
    const data = { code: form.code, version: form.version, params_json, is_default: form.is_default, enabled: form.enabled, remark: form.remark }
    if (form.id) await updatePacingProfile(form.id, data)
    else await createPacingProfile(data)
    ElMessage.success('已保存')
    dialog.visible = false
    await load()
  } finally {
    saving.value = false
  }
}

async function makeDefault(row) {
  await setDefaultPacingProfile(row.id)
  ElMessage.success('已设为默认')
  await load()
}

async function remove(row) {
  await ElMessageBox.confirm(`确定删除节奏档「${row.code} v${row.version}」吗？`, '删除确认', { type: 'warning' })
  await deletePacingProfile(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(load)
</script>

<style scoped>
.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0 14px;
}

.section-box {
  margin-bottom: 16px;
  padding: 14px 16px 6px;
  border-radius: var(--wxb-radius-sm);
  background: var(--wxb-bg-subtle);
  border: 1px solid var(--wxb-border-light);
}

.section-box-title {
  margin-bottom: 12px;
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  color: var(--wxb-primary-deep);
}

.wait-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 10px;
  width: 100%;
}

.wait-grid-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
  width: 100%;
}

.wait-grid .el-form-item,
.wait-grid-2 .el-form-item {
  margin-bottom: 0;
}
</style>
