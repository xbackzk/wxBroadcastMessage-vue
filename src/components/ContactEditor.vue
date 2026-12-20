<template>
  <div class="contact-editor">
    <div v-if="!readOnly" class="toolbar">
      <div class="spacer" />
      <el-button icon="Plus" @click="addRow">添加一行</el-button>
      <el-button type="primary" :disabled="!dirty" :loading="saving" @click="save">保存负责人</el-button>
      <el-button type="success" plain :loading="copying" @click="copyToGroup">复制到本群全部机构</el-button>
    </div>

    <AppTable :data="draft" empty-text="还没有配置负责人" table-layout="fixed" :show-overflow-tooltip="false">
      <el-table-column label="顺序" width="70" align="center">
        <template #default="{ $index }">
          <span class="seq-badge">{{ $index + 1 }}</span>
        </template>
      </el-table-column>
      <el-table-column label="上移 / 下移" width="110" align="center">
        <template #default="{ $index }">
          <div class="table-actions">
            <el-button link type="primary" icon="Top" :disabled="readOnly || $index === 0" @click="move($index, -1)" />
            <el-button link type="primary" icon="Bottom" :disabled="readOnly || $index === draft.length - 1" @click="move($index, 1)" />
          </div>
        </template>
      </el-table-column>
      <el-table-column label="群内昵称" min-width="180" align="center">
        <template #default="{ row }">
          <el-input v-model="row.mention_name" placeholder="和微信里显示的一模一样" :disabled="readOnly" />
        </template>
      </el-table-column>
      <el-table-column label="@ 时输入的过滤词" min-width="160" align="center">
        <template #default="{ row }">
          <el-input v-model="row.search_text" placeholder="可选，默认用昵称" :disabled="readOnly" />
        </template>
      </el-table-column>
      <el-table-column label="启用" width="84" align="center">
        <template #default="{ row }">
          <el-switch v-model="row.enabled" :disabled="readOnly" />
        </template>
      </el-table-column>
      <el-table-column label="备注" min-width="150" align="center">
        <template #default="{ row }">
          <el-input v-model="row.remark" placeholder="可选" :disabled="readOnly" />
        </template>
      </el-table-column>
      <el-table-column v-if="!readOnly" label="操作" width="84" align="center">
        <template #default="{ $index }">
          <el-button link type="danger" @click="draft.splice($index, 1)">删除</el-button>
        </template>
      </el-table-column>
    </AppTable>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { saveContacts, copyContacts } from '@/api/group'
import AppTable from '@/components/common/AppTable.vue'

const props = defineProps({
  groupId: { type: Number, required: true },
  institutionId: { type: Number, required: true },
  institutionName: { type: String, required: true },
  contacts: { type: Array, default: () => [] },
  siblingCount: { type: Number, default: 0 }
})
const emit = defineEmits(['saved'])
const readOnly = computed(() => useUserStore().isReadOnly)

const saving = ref(false)
const copying = ref(false)
const draft = ref([])
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(props.contacts))

watch(() => props.contacts, resetDraft, { immediate: true })

/** 外面重新加载了数据就把草稿重置 */
function resetDraft(contacts) {
  draft.value = contacts.map((c) => ({ mention_name: c.mention_name, search_text: c.search_text || '', enabled: c.enabled, remark: c.remark || '' }))
}

function addRow() {
  draft.value.push({ mention_name: '', search_text: '', enabled: true, remark: '' })
}

function move(index, offset) {
  const target = index + offset
  const rows = draft.value
  ;[rows[index], rows[target]] = [rows[target], rows[index]]
}

/** 保存时带着草稿发给后端，成功后通知父组件刷新 */
async function save() {
  if (draft.value.some((c) => !c.mention_name.trim())) {
    ElMessage.warning('有行的昵称是空的，先填上或删掉这行')
    return
  }
  saving.value = true
  try {
    await saveContacts(
      props.groupId,
      props.institutionId,
      draft.value.map((c) => ({ ...c, mention_name: c.mention_name.trim(), search_text: c.search_text.trim() }))
    )
    ElMessage.success('负责人已保存')
    emit('saved')
  } finally {
    saving.value = false
  }
}

async function copyToGroup() {
  if (dirty.value) {
    ElMessage.warning('先保存当前修改，再复制到其它机构')
    return
  }
  await ElMessageBox.confirm(`把「${props.institutionName}」的负责人原样盖到本群其它 ${props.siblingCount} 个机构上？目标机构原有的名单会被替换。`, '复制负责人', { type: 'warning' })
  copying.value = true
  try {
    const count = await copyContacts(props.groupId, props.institutionId)
    ElMessage.success(`已复制到 ${count} 个机构`)
    emit('saved')
  } finally {
    copying.value = false
  }
}
</script>

<style scoped>
.seq-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
  font-weight: 600;
  font-size: var(--wxb-font-xs);
}
</style>
