<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <div class="spacer" />
        <el-button v-if="!readOnly" type="primary" icon="Plus" @click="openForm(null)">新增收件人</el-button>
      </template>

      <AppTable :data="rows" :loading="loading">
        <el-table-column prop="email" label="邮箱" min-width="180" align="center" />
        <el-table-column label="状态" min-width="130" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :text="row.enabled ? '启用' : '停用'" :type="row.enabled ? 'success' : 'info'" dot />
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="160" align="center">
          <template #default="{ row }">
            <span :class="{ muted: !row.remark }">{{ fmtText(row.remark) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="录入人" min-width="130" align="center">
          <template #default="{ row }">{{ fmtText(row.created_by) }}</template>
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
      :title="form.id ? '编辑收件人' : '新增收件人'"
      size="sm"
      :confirm-loading="saving"
      @confirm="submit"
      @closed="formRef?.clearValidate()"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="auto">
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="form.email" placeholder="name@example.com" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" placeholder="比如：张三（运营）" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { listRecipients, createRecipient, updateRecipient, deleteRecipient } from '@/api/notify'
import { fmtText } from '@/utils/format'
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
const form = reactive({ id: null, email: '', remark: '', enabled: true })
const rules = {
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '邮箱格式不对', trigger: 'blur' }
  ]
}

async function load() {
  loading.value = true
  try {
    rows.value = await listRecipients()
  } finally {
    loading.value = false
  }
}

function openForm(row) {
  Object.assign(form, row ? { id: row.id, email: row.email, remark: row.remark || '', enabled: row.enabled } : { id: null, email: '', remark: '', enabled: true })
  dialog.visible = true
}

async function submit() {
  await formRef.value.validate()
  saving.value = true
  try {
    const data = { email: form.email, remark: form.remark, enabled: form.enabled }
    if (form.id) await updateRecipient(form.id, data)
    else await createRecipient(data)
    ElMessage.success('已保存')
    dialog.visible = false
    await load()
  } finally {
    saving.value = false
  }
}

/** 删除前确认一下，删了这个邮箱就收不到通知了 */
async function remove(row) {
  await ElMessageBox.confirm(`删除「${row.email}」后这个邮箱就收不到通知了，确定？`, '删除收件人', { type: 'warning' })
  await deleteRecipient(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(load)
</script>
