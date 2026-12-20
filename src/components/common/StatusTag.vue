<template>
  <el-tag :type="resolvedType" :effect="effect" :size="size" class="status-tag">
    <span class="status-tag-inner">
      <span v-if="dot" class="status-dot" :class="`dot-${resolvedType}`" />
      <span>{{ resolvedText }}</span>
    </span>
  </el-tag>
</template>

<script setup>
import { computed } from 'vue'
import { label, tagType } from '@/constants/labels'

const props = defineProps({
  map: { type: Object, default: null },
  code: { type: [String, Number, Boolean], default: '' },
  text: { type: String, default: '' },
  type: { type: String, default: '' },
  effect: { type: String, default: 'light' },
  size: { type: String, default: 'small' },
  dot: { type: Boolean, default: false }
})

const resolvedText = computed(() => {
  if (props.text) return props.text
  if (props.map) return label(props.map, props.code)
  return String(props.code ?? '—')
})

const resolvedType = computed(() => {
  if (props.type) return props.type
  if (props.map) return tagType(props.map, props.code)
  return 'info'
})
</script>

<style scoped>
.status-tag {
  font-weight: 500;
}

.status-tag-inner {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.dot-primary {
  background: var(--el-color-primary);
}

.dot-success {
  background: var(--el-color-success);
}

.dot-warning {
  background: var(--el-color-warning);
}

.dot-danger {
  background: var(--el-color-danger);
}

.dot-info {
  background: var(--el-color-info);
}
</style>
