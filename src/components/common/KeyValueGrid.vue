<template>
  <div class="kv-grid" :style="{ '--kv-cols': columns }">
    <div v-for="(item, index) in items" :key="item.key || index" class="kv-item">
      <span class="kv-label">{{ item.label }}</span>
      <span class="kv-value" :class="{ mono: item.mono }">
        <StatusTag v-if="item.tagType" :text="item.value" :type="item.tagType" :effect="item.tagEffect || 'light'" />
        <template v-else>{{ item.value }}</template>
      </span>
    </div>
  </div>
</template>

<script setup>
import StatusTag from './StatusTag.vue'

defineProps({
  items: { type: Array, default: () => [] },
  columns: { type: Number, default: 1 }
})
</script>

<style scoped>
.kv-grid {
  display: grid;
  grid-template-columns: repeat(var(--kv-cols, 1), minmax(0, 1fr));
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-sm);
  overflow: hidden;
  background: #ffffff;
}

.kv-item {
  display: grid;
  grid-template-columns: minmax(110px, 38%) minmax(0, 1fr);
  align-items: center;
  border-bottom: 1px solid var(--wxb-border-light);
}

.kv-item:last-child {
  border-bottom: none;
}

.kv-label {
  padding: 9px 12px;
  background: var(--wxb-bg-table-head);
  color: #294670;
  font-size: var(--wxb-font-xs);
  font-weight: 500;
  height: 100%;
  display: flex;
  align-items: center;
  border-right: 1px solid var(--wxb-border-light);
}

.kv-value {
  padding: 9px 12px;
  color: var(--wxb-text-primary);
  font-size: var(--wxb-font-sm);
  word-break: break-word;
}

@media (max-width: 600px) {
  .kv-grid {
    grid-template-columns: 1fr;
  }

  .kv-item {
    grid-template-columns: 1fr;
  }

  .kv-label {
    border-right: none;
    border-bottom: 1px solid var(--wxb-border-light);
    padding: 6px 12px;
  }
}
</style>
