<template>
  <div class="scope-selector">
    <div class="scope-cards">
      <div
        class="scope-card"
        :class="{ 'is-active is-public': isPublic, 'is-disabled': disabled }"
        @click="selectPrimaryMode('PUBLIC')"
      >
        <div class="scope-card-head">
          <el-icon class="scope-icon public"><Unlock /></el-icon>
          <span class="scope-title">全公司公开</span>
          <span class="scope-radio">
            <el-icon v-if="isPublic" :size="11"><Check /></el-icon>
          </span>
        </div>
        <p class="scope-desc">全员可查，仅上传人与管理员可删改</p>
      </div>

      <div
        class="scope-card"
        :class="{ 'is-active is-restricted': !isPublic, 'is-disabled': disabled }"
        @click="selectPrimaryMode('RESTRICTED')"
      >
        <div class="scope-card-head">
          <el-icon class="scope-icon restricted"><Lock /></el-icon>
          <span class="scope-title">隐私 / 限制范围</span>
          <span class="scope-radio">
            <el-icon v-if="!isPublic" :size="11"><Check /></el-icon>
          </span>
        </div>
        <p class="scope-desc">仅自己、指定部门或管理员可见</p>
      </div>
    </div>

    <div v-if="!isPublic" class="restricted-panel">
      <div class="sub-options">
        <button
          v-for="opt in restrictedOptions"
          :key="opt.value"
          type="button"
          :disabled="disabled"
          class="sub-pill"
          :class="{ 'is-selected': scopeType === opt.value }"
          @click="selectSubScope(opt.value)"
        >
          <el-icon :size="14"><component :is="opt.icon" /></el-icon>
          <span>{{ opt.label }}</span>
        </button>
      </div>

      <div v-if="scopeType === 'DEPT'" class="dept-picker-wrap">
        <el-tree-select
          :model-value="deptIds"
          :data="deptOptions"
          :props="{ label: 'label', children: 'children', value: 'id' }"
          node-key="id"
          multiple
          check-strictly
          show-checkbox
          filterable
          clearable
          collapse-tags
          collapse-tags-tooltip
          :disabled="disabled"
          placeholder="请选择授权部门（可多选）"
          no-data-text="暂无部门数据"
          style="width: 100%"
          @update:model-value="handleDeptChange"
        />
      </div>
    </div>

    <div v-if="isPublic" class="security-tip">
      <el-icon :size="15" class="tip-icon"><InfoFilled /></el-icon>
      <span>公开资料全员可检索，请勿包含客户底价、个人证件等敏感内容。</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  scopeType: { type: String, default: 'PUBLIC' },
  deptIds: { type: Array, default: () => [] },
  deptOptions: { type: Array, default: () => [] },
  isAdmin: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false }
})

const emit = defineEmits(['update:scopeType', 'update:deptIds'])

const isPublic = computed(() => props.scopeType === 'PUBLIC')

const restrictedOptions = computed(() => {
  const list = [
    { value: 'PERSONAL', label: '仅自己可见', icon: 'User' },
    { value: 'DEPT', label: '指定部门可见', icon: 'OfficeBuilding' }
  ]
  if (props.isAdmin) {
    list.push({ value: 'ADMIN_ONLY', label: '仅管理员可见', icon: 'Key' })
  }
  return list
})

function selectPrimaryMode(mode) {
  if (props.disabled) return
  if (mode === 'PUBLIC') {
    emit('update:scopeType', 'PUBLIC')
    emit('update:deptIds', [])
  } else if (props.scopeType === 'PUBLIC') {
    emit('update:scopeType', 'PERSONAL')
  }
}

function selectSubScope(val) {
  if (props.disabled) return
  emit('update:scopeType', val)
  if (val !== 'DEPT') {
    emit('update:deptIds', [])
  }
}

function handleDeptChange(vals) {
  emit('update:deptIds', Array.isArray(vals) ? vals : [])
}
</script>

<style scoped>
.scope-selector {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.scope-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.scope-card {
  border: 1px solid var(--wxb-border);
  border-radius: var(--wxb-radius-sm);
  padding: 11px 13px;
  background: #ffffff;
  cursor: pointer;
  transition: border-color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
}

.scope-card:hover:not(.is-disabled) {
  border-color: var(--wxb-border-hover);
}

.scope-card.is-disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.scope-card.is-active.is-public {
  border-color: #12b76a;
  background: #f3fcf7;
  box-shadow: 0 0 0 2px rgba(18, 183, 106, 0.1);
}

.scope-card.is-active.is-public .scope-radio {
  background: #12b76a;
  border-color: #12b76a;
  color: #ffffff;
}

.scope-card.is-active.is-restricted {
  border-color: var(--wxb-primary);
  background: var(--wxb-primary-softer);
  box-shadow: 0 0 0 2px rgba(29, 99, 237, 0.1);
}

.scope-card.is-active.is-restricted .scope-radio {
  background: var(--wxb-primary);
  border-color: var(--wxb-primary);
  color: #ffffff;
}

.scope-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.scope-icon {
  font-size: 16px;
}

.scope-icon.public {
  color: #12b76a;
}

.scope-icon.restricted {
  color: var(--wxb-primary);
}

.scope-title {
  flex: 1;
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.scope-radio {
  width: 17px;
  height: 17px;
  border-radius: 50%;
  border: 1.5px solid var(--wxb-border);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  flex-shrink: 0;
}

.scope-desc {
  margin: 0;
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-secondary);
  line-height: 1.45;
}

.restricted-panel {
  background: var(--wxb-bg-subtle);
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-sm);
  padding: 12px;
}

.sub-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.sub-pill {
  border: 1px solid var(--wxb-border);
  background: #ffffff;
  color: var(--wxb-text-regular);
  border-radius: 7px;
  padding: 6px 12px;
  font-size: var(--wxb-font-xs);
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.sub-pill:hover:not(:disabled) {
  border-color: var(--wxb-primary);
  color: var(--wxb-primary);
}

.sub-pill.is-selected {
  border-color: var(--wxb-primary);
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
  font-weight: 600;
}

.sub-pill:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.dept-picker-wrap {
  margin-top: 10px;
}

.security-tip {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: var(--wxb-font-xs);
  color: #92400e;
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: var(--wxb-radius-sm);
  padding: 8px 11px;
}

.tip-icon {
  color: #f59e0b;
  flex-shrink: 0;
}

@media (max-width: 640px) {
  .scope-cards {
    grid-template-columns: 1fr;
  }
}
</style>
