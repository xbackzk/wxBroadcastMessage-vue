<template>
  <div class="image-metadata-fields">
    <div class="metadata-grid">
      <el-input
        :model-value="modelValue.vehicleBrand"
        maxlength="100"
        :disabled="disabled"
        placeholder="车辆品牌，如：宝马"
        @update:model-value="update('vehicleBrand', $event)"
      />
      <el-input
        :model-value="modelValue.vehicleModel"
        maxlength="100"
        :disabled="disabled"
        placeholder="车型，如：X5"
        @update:model-value="update('vehicleModel', $event)"
      />
      <el-input
        :model-value="modelValue.vehicleYear"
        maxlength="40"
        :disabled="disabled"
        placeholder="年款，如：2024"
        @update:model-value="update('vehicleYear', $event)"
      />
      <el-input
        :model-value="modelValue.productModel"
        maxlength="150"
        :disabled="disabled"
        placeholder="产品型号（可选）"
        @update:model-value="update('productModel', $event)"
      />
      <el-input
        :model-value="modelValue.installPosition"
        maxlength="150"
        :disabled="disabled"
        placeholder="安装位置，如：保险盒"
        @update:model-value="update('installPosition', $event)"
      />
      <el-input
        :model-value="modelValue.tags"
        maxlength="500"
        :disabled="disabled"
        placeholder="检索标签，逗号分隔"
        @update:model-value="update('tags', $event)"
      />
      <div class="step-field">
        <span>步骤序号</span>
        <el-input-number
          :model-value="modelValue.stepNo"
          :min="0"
          :max="9999"
          :disabled="disabled"
          controls-position="right"
          @update:model-value="update('stepNo', $event)"
        />
      </div>
    </div>
    <el-input
      :model-value="modelValue.description"
      type="textarea"
      :rows="2"
      maxlength="2000"
      :disabled="disabled"
      placeholder="安装说明（可选）：填写真实的接线、位置和注意事项，便于 AI 准确回答"
      @update:model-value="update('description', $event)"
    />
  </div>
</template>

<script setup>
const props = defineProps({
  modelValue: { type: Object, required: true },
  disabled: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue'])

function update(field, value) {
  emit('update:modelValue', { ...props.modelValue, [field]: value })
}
</script>

<style scoped>
.image-metadata-fields {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.metadata-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.step-field {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
  white-space: nowrap;
}

.step-field :deep(.el-input-number) {
  flex: 1;
  width: auto;
}

@media (max-width: 600px) {
  .metadata-grid {
    grid-template-columns: 1fr;
  }
}
</style>
