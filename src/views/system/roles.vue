<template>
  <div class="page">
    <el-card shadow="never">
      <template #header>
        <div class="card-head">
          <span>角色与权限</span>
          <el-button type="primary" icon="Plus" @click="openForm()">新增角色</el-button>
        </div>
      </template>
      <el-table v-loading="loading" :data="roles" stripe>
        <el-table-column prop="role_name" label="角色名称" min-width="140" />
        <el-table-column prop="role_key" label="角色标识" min-width="150" />
        <el-table-column label="数据范围" min-width="150">
          <template #default="{ row }">{{ scopeText(row.data_scope) }}</template>
        </el-table-column>
        <el-table-column prop="user_count" label="用户数" width="90" align="center" />
        <el-table-column prop="permission_count" label="权限数" width="90" align="center" />
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">{{ row.status ? '启用' : '停用' }}</template>
        </el-table-column>
        <el-table-column prop="remark" label="说明" min-width="200" show-overflow-tooltip />
        <el-table-column label="操作" width="240" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openForm(row)">编辑</el-button>
            <el-button link type="primary" @click="openPermissions(row)">权限</el-button>
            <el-button v-if="row.role_key !== 'ADMIN'" link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="formVisible" :title="form.id ? '编辑角色' : '新增角色'" width="620px">
      <el-form label-width="95px">
        <el-form-item label="角色标识" required>
          <el-input v-model="form.role_key" :disabled="form.id && form.role_key === 'ADMIN'" placeholder="如 OPERATOR" />
        </el-form-item>
        <el-form-item label="角色名称" required>
          <el-input v-model="form.role_name" placeholder="如 运营人员" />
        </el-form-item>
        <el-form-item label="数据范围">
          <el-select v-model="form.data_scope" style="width: 100%">
            <el-option label="全部部门" value="ALL" />
            <el-option label="本部门" value="DEPT" />
            <el-option label="本部门及下级" value="DEPT_AND_CHILD" />
            <el-option label="自定义部门（sys_role_dept）" value="CUSTOM" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.remark" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="权限点">
          <el-checkbox-group v-model="form.permission_ids" class="perm-grid">
            <el-checkbox v-for="perm in permissions" :key="perm.id" :value="perm.id">
              {{ perm.perm_name }} <span class="perm-key">{{ perm.perm_key }}</span>
            </el-checkbox>
          </el-checkbox-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { listRoles, listPermissions, createRole, updateRole, deleteRole, getRolePermissions } from '@/api/rbac'

const loading = ref(false)
const saving = ref(false)
const roles = ref([])
const permissions = ref([])
const formVisible = ref(false)
const form = reactive({
  id: null,
  role_key: '',
  role_name: '',
  data_scope: 'DEPT_AND_CHILD',
  enabled: true,
  remark: '',
  permission_ids: []
})

const scopeText = (scope) => ({
  ALL: '全部部门',
  DEPT: '本部门',
  DEPT_AND_CHILD: '本部门及下级',
  CUSTOM: '自定义部门'
}[scope] || scope)

async function load() {
  loading.value = true
  try {
    const [roleRows, permRows] = await Promise.all([listRoles(), listPermissions()])
    roles.value = roleRows || []
    permissions.value = permRows || []
  } finally {
    loading.value = false
  }
}

async function openForm(row) {
  Object.assign(form, {
    id: row?.id || null,
    role_key: row?.role_key || '',
    role_name: row?.role_name || '',
    data_scope: row?.data_scope || 'DEPT_AND_CHILD',
    enabled: row ? Boolean(row.status) : true,
    remark: row?.remark || '',
    permission_ids: []
  })
  if (row?.id) {
    form.permission_ids = (await getRolePermissions(row.id)) || []
  }
  formVisible.value = true
}

async function openPermissions(row) {
  await openForm(row)
}

async function save() {
  if (!form.role_key.trim() || !form.role_name.trim()) {
    ElMessage.warning('请填写角色标识和角色名称')
    return
  }
  saving.value = true
  try {
    const payload = {
      role_key: form.role_key,
      role_name: form.role_name,
      data_scope: form.data_scope,
      status: form.enabled ? 1 : 0,
      remark: form.remark,
      permission_ids: form.permission_ids
    }
    if (form.id) await updateRole(form.id, payload)
    else await createRole(payload)
    ElMessage.success('角色已保存')
    formVisible.value = false
    await load()
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  await ElMessageBox.confirm(`确定删除角色「${row.role_name}」吗？`, '删除确认', { type: 'warning' })
  await deleteRole(row.id)
  ElMessage.success('角色已删除')
  await load()
}

onMounted(load)
</script>

<style scoped>
.card-head { display: flex; align-items: center; justify-content: space-between; }
.perm-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 18px; }
.perm-key { color: #94a3b8; font-size: 12px; margin-left: 4px; }
</style>
