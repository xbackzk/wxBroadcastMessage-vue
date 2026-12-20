<template>
  <AppDialog
    :model-value="modelValue"
    :title="dialogTitle"
    size="xxl"
    :show-footer="false"
    :close-on-click-modal="true"
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <GroupDetailContent
      v-if="modelValue && groupId"
      :group-id="groupId"
      :show-title="false"
      @loaded="currentGroup = $event"
      @changed="emit('changed')"
    />
  </AppDialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import AppDialog from '@/components/common/AppDialog.vue'
import GroupDetailContent from '@/components/GroupDetailContent.vue'

const props = defineProps({
  modelValue: { type: Boolean, required: true },
  groupId: { type: Number, default: null },
  groupName: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue', 'changed'])
const currentGroup = ref(null)

const dialogTitle = computed(() => {
  const name = currentGroup.value?.display_name || props.groupName
  return name ? `群详情 · ${name}` : '群详情'
})

watch(
  () => props.groupId,
  () => {
    currentGroup.value = null
  }
)
</script>
