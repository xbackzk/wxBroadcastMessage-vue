<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <div class="spacer" />
        <el-button v-if="!readOnly" type="primary" icon="Plus" @click="openForm(null)">新增适配档</el-button>
      </template>

      <AppTable :data="rows" :loading="loading">
        <el-table-column label="编码" min-width="200" align="center">
          <template #default="{ row }">
            <span class="mono">{{ fmtText(row.code) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="微信" min-width="150" align="center">
          <template #default="{ row }">{{ row.wechat_version_name }} ({{ row.wechat_version_code }})</template>
        </el-table-column>
        <el-table-column label="屏幕" min-width="200" align="center">
          <template #default="{ row }">
            {{ row.screen_width }} × {{ row.screen_height }} · 字体 {{ row.font_scale }} · {{ row.dark_mode ? '深色' : '浅色' }}
          </template>
        </el-table-column>
        <el-table-column label="系统版本" min-width="160" align="center">
          <template #default="{ row }">
            <span class="mono" :class="{ muted: !row.rom_version }">{{ fmtText(row.rom_version) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="控件树可读" min-width="120" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :text="row.tree_readable ? '是' : '否'" :type="row.tree_readable ? 'success' : 'info'" effect="plain" />
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="110" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :map="UI_PROFILE_STATE" :code="row.state" dot />
          </template>
        </el-table-column>
        <el-table-column label="验证时间" min-width="180" align="center">
          <template #default="{ row }">
            <span class="mono" :class="{ muted: !row.verified_at }">{{ fmtTime(row.verified_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="!readOnly" label="操作" min-width="140" align="center" fixed="right" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button link type="primary" @click="openForm(row)">编辑</el-button>
              <el-button link type="danger" @click="remove(row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </AppTable>
    </AppPageCard>

    <AppDialog
      v-model="dialog.visible"
      :title="form.id ? '编辑适配档' : '新增适配档'"
      size="lg"
      :confirm-loading="saving"
      @confirm="submit"
      @closed="formRef?.clearValidate()"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="auto">
        <div v-if="!form.id" class="preset-bar">
          <el-button type="primary" plain icon="MagicStick" @click="fillK90">
            填入红米 K90 实测默认值（微信 8.0.81 / 1156×2510 / 深色）
          </el-button>
        </div>

        <el-form-item label="编码" prop="code">
          <el-input v-model="form.code" :disabled="Boolean(form.id)" />
        </el-form-item>

        <div class="form-grid-2">
          <el-form-item label="微信版本名" prop="wechat_version_name">
            <el-input v-model="form.wechat_version_name" />
          </el-form-item>
          <el-form-item label="versionCode" prop="wechat_version_code">
            <el-input-number v-model="form.wechat_version_code" :min="1" :controls="false" style="width: 100%" />
          </el-form-item>
          <el-form-item label="屏幕宽" prop="screen_width">
            <el-input-number v-model="form.screen_width" :min="1" :controls="false" style="width: 100%" />
          </el-form-item>
          <el-form-item label="屏幕高" prop="screen_height">
            <el-input-number v-model="form.screen_height" :min="1" :controls="false" style="width: 100%" />
          </el-form-item>
          <el-form-item label="字体缩放">
            <el-input-number v-model="form.font_scale" :min="0.5" :max="2" :step="0.05" :controls="false" style="width: 100%" />
          </el-form-item>
          <el-form-item label="深色模式">
            <el-switch v-model="form.dark_mode" />
          </el-form-item>
        </div>

        <el-form-item label="系统版本">
          <el-input v-model="form.rom_version" />
        </el-form-item>
        <div class="form-grid-2">
          <el-form-item label="控件树可读">
            <el-switch v-model="form.tree_readable" />
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="form.state" style="width: 100%">
              <el-option v-for="(item, value) in UI_PROFILE_STATE" :key="value" :label="item.text" :value="value" />
            </el-select>
          </el-form-item>
        </div>
        <el-form-item label="界面参数" prop="params_json">
          <el-input v-model="paramsText" type="textarea" :rows="7" class="mono" />
        </el-form-item>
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
import { listUiProfiles, createUiProfile, updateUiProfile, deleteUiProfile } from '@/api/uiProfile'
import { UI_PROFILE_STATE } from '@/constants/labels'
import { fmtText, fmtTime } from '@/utils/format'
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
const paramsText = ref('{}')
const form = reactive({
  id: null,
  code: '',
  wechat_version_code: undefined,
  wechat_version_name: '',
  screen_width: undefined,
  screen_height: undefined,
  font_scale: 1.0,
  dark_mode: false,
  rom_version: '',
  tree_readable: true,
  state: 'DRAFT',
  remark: ''
})
const rules = {
  code: [{ required: true, message: '请输入编码', trigger: 'blur' }],
  wechat_version_name: [{ required: true, message: '请输入微信版本名', trigger: 'blur' }],
  wechat_version_code: [{ required: true, message: '请输入 versionCode', trigger: 'blur' }],
  screen_width: [{ required: true, message: '请输入屏幕宽', trigger: 'blur' }],
  screen_height: [{ required: true, message: '请输入屏幕高', trigger: 'blur' }]
}

/** 2026-12-19 在红米 K90 上实测出来的那套参数，蓝图 13.8 里记的坐标都在这 */
function k90Defaults() {
  return {
    code: 'wechat-3240_1156x2510_font1.00_dark',
    wechat_version_code: 3240,
    wechat_version_name: '8.0.81',
    screen_width: 1156,
    screen_height: 2510,
    font_scale: 1.0,
    dark_mode: true,
    rom_version: 'OS4.0.7.0.XPKCNXM',
    tree_readable: true,
    state: 'DRAFT',
    params_json: {
      out_avatar_min_x: 900,
      bottom_dead_zone: 110,
      picker_tab_y: 332,
      panel_swipe: [1000, 2170, 150, 2170],
      history_swipe: [578, 1900, 578, 700]
    }
  }
}

async function load() {
  loading.value = true
  try {
    rows.value = await listUiProfiles()
  } finally {
    loading.value = false
  }
}

function openForm(row) {
  Object.assign(
    form,
    row
      ? { id: row.id, code: row.code, wechat_version_code: row.wechat_version_code, wechat_version_name: row.wechat_version_name, screen_width: row.screen_width, screen_height: row.screen_height, font_scale: Number(row.font_scale), dark_mode: row.dark_mode, rom_version: row.rom_version || '', tree_readable: row.tree_readable, state: row.state, remark: row.remark || '' }
      : { id: null, code: '', wechat_version_code: undefined, wechat_version_name: '', screen_width: undefined, screen_height: undefined, font_scale: 1.0, dark_mode: false, rom_version: '', tree_readable: true, state: 'DRAFT', remark: '' }
  )
  paramsText.value = JSON.stringify(row?.params_json || {}, null, 2)
  dialog.visible = true
}

function fillK90() {
  const { params_json, ...rest } = k90Defaults()
  Object.assign(form, rest)
  paramsText.value = JSON.stringify(params_json, null, 2)
}

async function submit() {
  await formRef.value.validate()
  let params
  try {
    params = JSON.parse(paramsText.value)
  } catch {
    ElMessage.warning('界面参数不是合法的 JSON')
    return
  }
  saving.value = true
  try {
    const { id, ...data } = { ...form, params_json: params }
    if (id) await updateUiProfile(id, data)
    else await createUiProfile(data)
    ElMessage.success('已保存')
    dialog.visible = false
    await load()
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  await ElMessageBox.confirm(`确定删除适配档「${row.code}」吗？`, '删除确认', { type: 'warning' })
  await deleteUiProfile(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(load)
</script>

<style scoped>
.preset-bar {
  margin-bottom: 16px;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0 14px;
}
</style>
