<template>
  <el-dialog
    :model-value="modelValue"
    :width="dialogWidth"
    :close-on-click-modal="closeOnClickModal"
    :destroy-on-close="destroyOnClose"
    align-center
    append-to-body
    class="app-dialog"
    @update:model-value="emit('update:modelValue', $event)"
    @closed="emit('closed')"
  >
    <template #header>
      <div class="dialog-head">
        <span class="dialog-accent" />
        <span class="dialog-title">{{ title }}</span>
      </div>
    </template>

    <div class="dialog-body-scroll">
      <slot />
    </div>

    <template v-if="showFooter || $slots.footer" #footer>
      <slot name="footer">
        <div class="dialog-footer">
          <div class="dialog-footer-left">
            <slot name="footer-left" />
          </div>
          <div class="dialog-footer-right">
            <el-button @click="emit('update:modelValue', false)">{{ cancelText }}</el-button>
            <el-button type="primary" :loading="confirmLoading" :disabled="confirmDisabled" @click="emit('confirm')">
              {{ confirmText }}
            </el-button>
          </div>
        </div>
      </slot>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed } from 'vue'

const SIZE_WIDTHS = {
  sm: 'min(92vw, clamp(340px, 34vw, 480px))',
  md: 'min(92vw, clamp(360px, 42vw, 580px))',
  lg: 'min(94vw, clamp(380px, 52vw, 720px))',
  xl: 'min(94vw, clamp(420px, 64vw, 880px))',
  xxl: 'min(95vw, clamp(680px, 82vw, 1200px))'
}

const props = defineProps({
  modelValue: { type: Boolean, required: true },
  title: { type: String, default: '' },
  size: { type: String, default: 'md' },
  confirmText: { type: String, default: '保存' },
  cancelText: { type: String, default: '取消' },
  confirmLoading: { type: Boolean, default: false },
  confirmDisabled: { type: Boolean, default: false },
  showFooter: { type: Boolean, default: true },
  closeOnClickModal: { type: Boolean, default: false },
  destroyOnClose: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue', 'confirm', 'closed'])

const dialogWidth = computed(() => SIZE_WIDTHS[props.size] || props.size)
</script>

<style scoped>
.dialog-head {
  display: flex;
  align-items: center;
  gap: 9px;
  padding-right: 28px;
}

.dialog-accent {
  width: 4px;
  height: 16px;
  border-radius: 999px;
  background: linear-gradient(180deg, #3b82f6 0%, #1d63ed 100%);
  flex-shrink: 0;
}

.dialog-title {
  font-size: var(--wxb-font-md);
  font-weight: 600;
  color: var(--wxb-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dialog-body-scroll {
  max-height: min(76vh, 740px);
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: 2px;
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.dialog-footer-left,
.dialog-footer-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
