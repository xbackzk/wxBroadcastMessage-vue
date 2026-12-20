<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <el-input
          v-model="query.keyword"
          placeholder="编码 / 展示名 / 简称"
          prefix-icon="Search"
          clearable
          class="wxb-field-md"
          @keyup.enter="load"
          @clear="load"
        />
        <el-select v-model="query.enabled" placeholder="全部状态" clearable class="wxb-field-sm" @change="load">
          <el-option label="启用" :value="true" />
          <el-option label="停用" :value="false" />
        </el-select>
        <el-button type="primary" icon="Search" @click="load">查询</el-button>
        <div class="spacer" />
        <el-button v-if="!readOnly" type="primary" icon="Plus" @click="openForm(null)">新增机构</el-button>
      </template>

      <AppTable
        v-model:page="query.page"
        v-model:page-size="query.size"
        :data="rows"
        :loading="loading"
        :total="total"
        @page-change="load"
      >
        <el-table-column label="机构编码" min-width="140" align="center">
          <template #default="{ row }">
            <span class="mono">{{ fmtText(row.code) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="display_name" label="机构展示名" min-width="160" align="center" />
        <el-table-column prop="short_name" label="简称（文件名用）" min-width="150" align="center" />
        <el-table-column label="状态" min-width="120" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :text="row.enabled ? '启用' : '停用'" :type="row.enabled ? 'success' : 'info'" dot />
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="160" align="center">
          <template #default="{ row }">
            <span :class="{ muted: !row.remark }">{{ fmtText(row.remark) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="更新时间" min-width="180" align="center">
          <template #default="{ row }">
            <span class="mono">{{ fmtTime(row.updated_at) }}</span>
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
      :title="form.id ? '编辑机构' : '新增机构'"
      size="md"
      :confirm-loading="saving"
      @confirm="submit"
      @closed="formRef?.clearValidate()"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="auto">
        <el-form-item label="机构编码" prop="code">
          <el-input v-model="form.code" placeholder="与载重平台一致，如 ORG001" />
        </el-form-item>
        <el-form-item label="机构展示名" prop="display_name">
          <el-input v-model="form.display_name" placeholder="如 华东一店机构" />
        </el-form-item>
        <el-form-item label="机构简称" prop="short_name">
          <el-input v-model="form.short_name" placeholder="拼进文件名，如 华东一店" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="可选" />
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { listInstitutions, createInstitution, updateInstitution, deleteInstitution } from '@/api/institution'
import { fmtText, fmtTime } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const readOnly = computed(() => useUserStore().isReadOnly)
const loading = ref(false)
const saving = ref(false)
const rows = ref([])
const total = ref(0)
const query = reactive({ page: 1, size: 20, keyword: '', enabled: undefined })
const formRef = ref()
const dialog = reactive({ visible: false })
const form = reactive({ id: null, code: '', display_name: '', short_name: '', enabled: true, remark: '' })
const rules = {
  code: [{ required: true, message: '请输入机构编码', trigger: 'blur' }],
  display_name: [{ required: true, message: '请输入机构展示名', trigger: 'blur' }],
  short_name: [
    { required: true, message: '请输入机构简称', trigger: 'blur' },
    { pattern: /^[^/\\:*?"<>|]+$/, message: '不能包含 / \\ : * ? " < > |', trigger: 'blur' }
  ]
}

async function load() {
  loading.value = true
  try {
    const page = await listInstitutions({ ...query, enabled: query.enabled === '' ? undefined : query.enabled })
    rows.value = page.records
    total.value = page.total
  } finally {
    loading.value = false
  }
}

/** 新增和编辑共用一个弹窗，打开时把表单重置成空或者这一行的值 */
function openForm(row) {
  Object.assign(
    form,
    row
      ? { id: row.id, code: row.code, display_name: row.display_name, short_name: row.short_name, enabled: row.enabled, remark: row.remark || '' }
      : { id: null, code: '', display_name: '', short_name: '', enabled: true, remark: '' }
  )
  dialog.visible = true
}

async function submit() {
  await formRef.value.validate()
  saving.value = true
  try {
    const { id, ...data } = form
    if (id) await updateInstitution(id, data)
    else await createInstitution(data)
    ElMessage.success('已保存')
    dialog.visible = false
    await load()
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  await ElMessageBox.confirm(`确定删除机构「${row.display_name}」吗？被群引用的机构删不掉，只能停用。`, '删除确认', { type: 'warning' })
  await deleteInstitution(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(load)
</script>
