<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <div class="spacer" />
        <el-button type="primary" icon="Plus" @click="openForm(null)">新增用户</el-button>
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
        <el-table-column prop="username" label="用户名" min-width="140" align="center" />
        <el-table-column label="显示名" min-width="140" align="center">
          <template #default="{ row }">{{ fmtText(row.display_name) }}</template>
        </el-table-column>
        <el-table-column label="角色" min-width="120" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :map="ROLE" :code="row.role" effect="plain" />
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="120" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :text="row.enabled ? '启用' : '停用'" :type="row.enabled ? 'success' : 'info'" dot />
          </template>
        </el-table-column>
        <el-table-column label="最近登录" min-width="180" align="center">
          <template #default="{ row }">
            <span class="mono" :class="{ muted: !row.last_login_at }">{{ fmtTime(row.last_login_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" min-width="160" align="center" fixed="right" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button link type="primary" @click="openForm(row)">编辑</el-button>
              <el-button link type="warning" @click="openReset(row)">重置密码</el-button>
            </div>
          </template>
        </el-table-column>
      </AppTable>
    </AppPageCard>

    <AppDialog
      v-model="dialog.visible"
      :title="form.id ? '编辑用户' : '新增用户'"
      size="sm"
      :confirm-loading="saving"
      @confirm="submit"
      @closed="formRef?.clearValidate()"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="auto">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" :disabled="Boolean(form.id)" />
        </el-form-item>
        <el-form-item v-if="!form.id" label="密码" prop="password">
          <el-input v-model="form.password" type="password" show-password placeholder="至少 8 位" />
        </el-form-item>
        <el-form-item label="显示名">
          <el-input v-model="form.display_name" placeholder="可选" />
        </el-form-item>
        <el-form-item label="角色" prop="role">
          <el-select v-model="form.role" style="width: 100%">
            <el-option v-for="(item, value) in ROLE" :key="value" :label="item.text" :value="value" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </el-form>
    </AppDialog>

    <AppDialog
      v-model="reset.visible"
      :title="reset.row ? `重置密码 · ${reset.row.username}` : '重置密码'"
      size="sm"
      confirm-text="重置"
      :confirm-loading="saving"
      @confirm="submitReset"
    >
      <el-form label-width="auto">
        <el-form-item label="新密码" required>
          <el-input v-model="reset.password" type="password" show-password placeholder="至少 8 位" />
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listUsers, createUser, updateUser, resetPassword } from '@/api/user'
import { ROLE } from '@/constants/labels'
import { fmtText, fmtTime } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const loading = ref(false)
const saving = ref(false)
const rows = ref([])
const total = ref(0)
const query = reactive({ page: 1, size: 20 })
const formRef = ref()
const dialog = reactive({ visible: false })
const form = reactive({ id: null, username: '', password: '', display_name: '', role: 'OPERATOR', enabled: true })
const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 8, message: '密码至少 8 位', trigger: 'blur' }
  ],
  role: [{ required: true, message: '请选择角色', trigger: 'change' }]
}
const reset = reactive({ visible: false, row: null, password: '' })

async function load() {
  loading.value = true
  try {
    const page = await listUsers(query)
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
      ? { id: row.id, username: row.username, password: '', display_name: row.display_name || '', role: row.role, enabled: row.enabled }
      : { id: null, username: '', password: '', display_name: '', role: 'OPERATOR', enabled: true }
  )
  dialog.visible = true
}

async function submit() {
  await formRef.value.validate()
  saving.value = true
  try {
    if (form.id) await updateUser(form.id, { username: form.username, display_name: form.display_name, role: form.role, enabled: form.enabled })
    else await createUser({ username: form.username, password: form.password, display_name: form.display_name, role: form.role, enabled: form.enabled })
    ElMessage.success('已保存')
    dialog.visible = false
    await load()
  } finally {
    saving.value = false
  }
}

function openReset(row) {
  Object.assign(reset, { visible: true, row, password: '' })
}

async function submitReset() {
  if (reset.password.length < 8) {
    ElMessage.warning('密码至少 8 位')
    return
  }
  saving.value = true
  try {
    await resetPassword(reset.row.id, reset.password)
    ElMessage.success('密码已重置')
    reset.visible = false
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>
