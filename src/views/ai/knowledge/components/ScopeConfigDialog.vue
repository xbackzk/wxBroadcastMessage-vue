<template>
  <AppDialog
    :model-value="modelValue"
    title="调整资料可见权限"
    size="lg"
    confirm-text="保存并同步向量权限"
    :confirm-loading="saving"
    @update:model-value="handleVisibleChange"
    @confirm="handleSave"
  >
    <div v-if="document" class="doc-summary-banner">
      <div class="doc-name" :title="document.title">{{ document.title }}</div>
      <div class="doc-sub">
        上传人：{{ document.ownerName || '未知' }} · 修改权限后将自动同步至向量检索库
      </div>
    </div>

    <ScopeSelector
      v-model:scope-type="localScopeType"
      v-model:dept-ids="localDeptIds"
      :dept-options="deptOptions"
      :is-admin="isAdmin"
      :disabled="saving"
    />
  </AppDialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import AppDialog from '@/components/common/AppDialog.vue'
import ScopeSelector from './ScopeSelector.vue'
import { updateKbDocumentScope } from '@/api/ai/knowledge'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  document: { type: Object, default: null },
  deptOptions: { type: Array, default: () => [] },
  isAdmin: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue', 'saved'])

const localScopeType = ref('PUBLIC')
const localDeptIds = ref([])
const saving = ref(false)

watch(
  () => props.modelValue,
  (val) => {
    if (val && props.document) {
      localScopeType.value = props.document.scopeType || 'PERSONAL'
      localDeptIds.value = Array.isArray(props.document.deptIds) ? [...props.document.deptIds] : []
    }
  }
)

function handleVisibleChange(val) {
  if (!val && saving.value) return
  emit('update:modelValue', val)
}

async function handleSave() {
  if (!props.document) return
  if (localScopeType.value === 'DEPT' && localDeptIds.value.length === 0) {
    ElMessage.warning('选择「指定部门可见」时，请至少勾选一个部门')
    return
  }
  saving.value = true
  try {
    const deptIds = localScopeType.value === 'DEPT' ? [...localDeptIds.value] : []
    await updateKbDocumentScope(props.document.id, {
      scopeType: localScopeType.value,
      deptIds
    })
    emit('saved', {
      docId: props.document.id,
      scopeType: localScopeType.value,
      deptIds
    })
    ElMessage.success('可见权限已更新，正在同步至向量索引')
    emit('update:modelValue', false)
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.doc-summary-banner {
  background: var(--wxb-primary-softer);
  border: 1px solid var(--wxb-primary-border);
  border-radius: var(--wxb-radius-sm);
  padding: 11px 14px;
  margin-bottom: 16px;
}

.doc-name {
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  color: var(--wxb-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doc-sub {
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-secondary);
  margin-top: 4px;
}
</style>
