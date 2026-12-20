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
        <el-table-column label="版本" min-width="100" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :text="`v${row.version}`" type="primary" effect="plain" />
          </template>
        </el-table-column>
        <el-table-column prop="content" label="模板内容" min-width="220" align="center" />
        <el-table-column label="默认" min-width="110" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag v-if="row.is_default" text="默认" type="success" dot />
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="150" align="center">
          <template #default="{ row }">
            <span :class="{ muted: !row.remark }">{{ fmtText(row.remark) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="更新时间" min-width="180" align="center">
          <template #default="{ row }">
            <span class="mono">{{ fmtTime(row.updated_at) }}</span>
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
      :title="form.id ? '编辑模板' : '新建模板版本'"
      size="lg"
      :confirm-loading="saving"
      @confirm="submit"
      @closed="formRef?.clearValidate()"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="auto">
        <el-form-item label="编码" prop="code">
          <el-input v-model="form.code" placeholder="如 institution_notice" :disabled="Boolean(form.id)" />
        </el-form-item>
        <el-form-item v-if="!form.id" label="版本号">
          <el-input-number v-model="form.version" :min="1" placeholder="留空自动排" />
        </el-form-item>
        <el-form-item label="模板内容" prop="content">
          <el-input v-model="form.content" type="textarea" :rows="4" placeholder="以下是{institution_name}的异常车辆清单，请查收：" />
        </el-form-item>
        <el-form-item label="渲染预览">
          <div class="preview-box" :class="{ invalid: !endsWell }">
            <div class="preview-text">{{ preview || '—' }}</div>
            <div v-if="!endsWell" class="preview-status danger-text">结尾需为空格或标点</div>
          </div>
        </el-form-item>
        <el-form-item label="设为默认">
          <el-switch v-model="form.is_default" />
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
import { listTemplates, createTemplate, updateTemplate, setDefaultTemplate, deleteTemplate } from '@/api/template'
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
const form = reactive({ id: null, code: '', version: undefined, content: '', is_default: false, remark: '' })
const rules = {
  code: [{ required: true, message: '请输入模板编码', trigger: 'blur' }],
  content: [{ required: true, message: '请输入模板内容', trigger: 'blur' }]
}

const preview = computed(() => renderPreview(form.content))

/** 用示例机构名渲染一遍给运营看，顺便看结尾是不是空格或标点，和后端保存时的校验是同一个规则 */
function renderPreview(content) {
  return (content || '').replace('{institution_name}', '华东一店机构').replace('{date}', '20261219')
}
const endsWell = computed(() => !preview.value || /[\s\p{P}]$/u.test(preview.value))

async function load() {
  loading.value = true
  try {
    rows.value = await listTemplates()
  } finally {
    loading.value = false
  }
}

function openForm(row) {
  Object.assign(
    form,
    row
      ? { id: row.id, code: row.code, version: row.version, content: row.content, is_default: row.is_default, remark: row.remark || '' }
      : { id: null, code: 'institution_notice', version: undefined, content: '', is_default: false, remark: '' }
  )
  dialog.visible = true
}

async function submit() {
  await formRef.value.validate()
  if (!endsWell.value) {
    ElMessage.warning('模板渲染后要以空格或标点结尾')
    return
  }
  saving.value = true
  try {
    const data = { code: form.code, version: form.version, content: form.content, is_default: form.is_default, remark: form.remark }
    if (form.id) await updateTemplate(form.id, data)
    else await createTemplate(data)
    ElMessage.success('已保存')
    dialog.visible = false
    await load()
  } finally {
    saving.value = false
  }
}

async function makeDefault(row) {
  await setDefaultTemplate(row.id)
  ElMessage.success('已设为默认')
  await load()
}

async function remove(row) {
  await ElMessageBox.confirm(`确定删除模板「${row.code} v${row.version}」吗？`, '删除确认', { type: 'warning' })
  await deleteTemplate(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(load)
</script>

<style scoped>
.preview-box {
  width: 100%;
  padding: 10px 14px;
  border-radius: var(--wxb-radius-sm);
  background: var(--wxb-primary-softer);
  border: 1px solid var(--wxb-primary-border);
  line-height: 1.6;
}

.preview-box.invalid {
  background: #fef2f2;
  border-color: #fecaca;
}

.preview-text {
  color: var(--wxb-text-primary);
  font-size: var(--wxb-font-sm);
  word-break: break-word;
}

.preview-status {
  margin-top: 4px;
  font-size: var(--wxb-font-xs);
}
</style>
