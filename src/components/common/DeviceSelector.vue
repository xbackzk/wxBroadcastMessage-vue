<template>
  <el-select
    :model-value="modelValue"
    :placeholder="placeholder"
    class="wxb-field-lg device-selector"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <el-option
      v-for="d in devices"
      :key="d.id"
      :value="d.id"
      :label="`${d.name} · ${d.account_label || '未绑账号'}`"
    >
      <div class="device-option">
        <span class="device-dot" :class="{ on: d.online }" />
        <span class="device-name">{{ d.name }}</span>
        <span class="device-account">{{ d.account_label || '未绑账号' }}</span>
      </div>
    </el-option>
  </el-select>
</template>

<script setup>
defineProps({
  modelValue: { type: [Number, String], default: undefined },
  devices: { type: Array, default: () => [] },
  placeholder: { type: String, default: '选一台设备' }
})

const emit = defineEmits(['update:modelValue'])
</script>

<style scoped>
.device-option {
  display: flex;
  align-items: center;
  gap: 8px;
}

.device-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #cbd5e1;
  flex-shrink: 0;
}

.device-dot.on {
  background: var(--el-color-success);
  box-shadow: 0 0 0 3px rgba(18, 183, 106, 0.16);
}

.device-name {
  font-weight: 500;
  color: var(--wxb-text-primary);
}

.device-account {
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
  margin-left: auto;
}
</style>
