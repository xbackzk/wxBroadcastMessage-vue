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
            <span>{{ (row.roles || [row.role]).join('、') }}</span>
          </template>
        </el-table-column>
        <el-table-column label="部门" min-width="130" align="center">
          <template #default="{ row }">{{ row.dept_name || '—' }}</template>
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
        <el-form-item label="部门" prop="dept_id">
          <el-select v-model="form.dept_id" :disabled="Boolean(form.kb_user_id)" style="width: 100%"
                     :placeholder="form.kb_user_id ? '由 AiChat 用户自动带出' : '请选择部门'">
            <el-option v-for="dept in departmentOptions" :key="dept.dept_id"
                       :label="`${dept.dept_name || '未命名部门'}（ID：${dept.dept_id}）`" :value="dept.dept_id" />
          </el-select>
        </el-form-item>
        <el-form-item label="知识库用户ID">
          <el-select v-model="form.kb_user_id" clearable filterable style="width: 100%"
                     placeholder="选择 AiChat 用户" @change="onKbUserChange">
            <el-option v-for="user in aiChatUsers" :key="user.user_id" :disabled="user.status !== '0'"
                       :label="`${user.nick_name || user.user_name}（${user.user_name}，ID：${user.user_id}）`"
                       :value="user.user_id" />
          </el-select>
          <div class="field-help">选择后自动绑定该 AiChat 用户的部门，销售单查询按此用户和部门校验权限</div>
        </el-form-item>
        <el-form-item label="角色" prop="role_ids">
          <el-select v-model="form.role_ids" multiple style="width: 100%" placeholder="可分配多个角色">
            <el-option v-for="item in roles" :key="item.id" :label="`${item.role_name}（${item.role_key}）`" :value="item.id" />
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
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listUsers, listAiChatUsers, createUser, updateUser, resetPassword } from '@/api/user'
import { listRoles, listDepts } from '@/api/rbac'
import { fmtText, fmtTime } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const loading = ref(false)
const saving = ref(false)
const rows = ref([])
const roles = ref([])
const depts = ref([])
const aiChatUsers = ref([])
const total = ref(0)
const query = reactive({ page: 1, size: 20 })
const formRef = ref()
const dialog = reactive({ visible: false })
const form = reactive({ id: null, username: '', password: '', display_name: '', role_ids: [], dept_id: 101,
  kb_user_id: undefined, enabled: true })
const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 8, message: '密码至少 8 位', trigger: 'blur' }
  ],
  role_ids: [{ required: true, type: 'array', min: 1, message: '至少选择一个角色', trigger: 'change' }],
  dept_id: [{ required: true, message: '请选择部门', trigger: 'change' }]
}
const reset = reactive({ visible: false, row: null, password: '' })
const departmentOptions = computed(() => {
  const merged = new Map()
  for (const dept of depts.value) merged.set(dept.dept_id, dept)
  for (const user of aiChatUsers.value) {
    if (user.dept_id && !merged.has(user.dept_id)) {
      merged.set(user.dept_id, { dept_id: user.dept_id, dept_name: user.dept_name })
    }
  }
  return [...merged.values()]
})

async function load() {
  loading.value = true
  try {
    const [page, roleRows, deptRows, aiChatUserRows] = await Promise.all([
      listUsers(query), listRoles(), listDepts(), listAiChatUsers()
    ])
    rows.value = page.records
    total.value = page.total
    roles.value = roleRows || []
    depts.value = deptRows || []
    aiChatUsers.value = aiChatUserRows || []
  } finally {
    loading.value = false
  }
}

function openForm(row) {
  const roleKeys = row?.roles?.length ? row.roles : (row?.role ? [row.role] : [])
  const roleIds = roleKeys.map((key) => roles.value.find((item) => item.role_key === key)?.id).filter(Boolean)
  Object.assign(
    form,
    row
      ? { id: row.id, username: row.username, password: '', display_name: row.display_name || '',
          role_ids: roleIds, dept_id: row.dept_id || 101, kb_user_id: row.kb_user_id || undefined, enabled: row.enabled }
      : { id: null, username: '', password: '', display_name: '', role_ids: [], dept_id: 101,
          kb_user_id: undefined, enabled: true }
  )
  dialog.visible = true
}

function onKbUserChange(userId) {
  if (!userId) {
    form.dept_id = 101
    return
  }
  const user = aiChatUsers.value.find((item) => item.user_id === userId)
  form.dept_id = user?.dept_id || undefined
}

async function submit() {
  await formRef.value.validate()
  saving.value = true
  try {
    const selectedRoles = form.role_ids.map((id) => roles.value.find((item) => item.id === id)).filter(Boolean)
    const primary = selectedRoles.find((item) => item.role_key === 'ADMIN') || selectedRoles[0]
    const payload = {
      username: form.username,
      display_name: form.display_name,
      role: primary?.role_key || 'OPERATOR',
      role_ids: form.role_ids,
      dept_id: form.dept_id,
      kb_user_id: form.kb_user_id,
      enabled: form.enabled
    }
    if (form.id) await updateUser(form.id, payload)
    else await createUser({ ...payload, password: form.password })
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
