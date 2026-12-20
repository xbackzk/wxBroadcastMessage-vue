<template>
  <section class="app-section">
    <div v-if="title || $slots.header" class="section-header">
      <slot name="header">
        <div class="section-header-bar">
          <div class="section-header-left">
            <span class="section-title-accent" />
            <span class="section-title-text">{{ title }}</span>
            <slot name="header-sub" />
          </div>
          <div v-if="$slots['header-extra']" class="section-header-extra">
            <slot name="header-extra" />
          </div>
        </div>
      </slot>
    </div>

    <div v-if="$slots.toolbar" class="toolbar">
      <slot name="toolbar" />
    </div>

    <slot />
  </section>
</template>

<script setup>
defineProps({
  title: { type: String, default: '' }
})
</script>

<style scoped>
.app-section {
  width: 100%;
  min-width: 0;
}

.section-header {
  margin-bottom: clamp(10px, 0.95vw, 14px);
}

.section-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.section-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  min-width: 0;
}

.section-title-accent {
  width: 4px;
  height: 16px;
  border-radius: 999px;
  background: linear-gradient(180deg, #3b82f6 0%, #1d63ed 100%);
  flex-shrink: 0;
}

.section-title-text {
  font-size: var(--wxb-font-md);
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.section-header-extra {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
