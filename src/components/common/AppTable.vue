<template>
  <div class="app-table-wrap">
    <el-table
      v-loading="loading"
      :data="data"
      :border="border"
      :stripe="stripe"
      :max-height="maxHeight"
      :size="size"
      :row-key="rowKey"
      :empty-text="emptyText"
      :table-layout="tableLayout"
      :show-overflow-tooltip="showOverflowTooltip"
      class="app-table"
      v-bind="$attrs"
    >
      <slot />
      <template #empty>
        <el-empty :description="emptyText" :image-size="68" />
      </template>
    </el-table>

    <div v-if="total !== null" class="pager">
      <el-pagination
        :current-page="page"
        :page-size="pageSize"
        :total="total"
        :layout="pagerLayout"
        :page-sizes="pageSizes"
        background
        @update:current-page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
        @change="emit('page-change')"
      />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

defineOptions({ inheritAttrs: false })

const props = defineProps({
  data: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  emptyText: { type: String, default: '暂无数据' },
  stripe: { type: Boolean, default: false },
  border: { type: Boolean, default: true },
  maxHeight: { type: [String, Number], default: undefined },
  size: { type: String, default: undefined },
  rowKey: { type: [String, Function], default: undefined },
  tableLayout: { type: String, default: 'fixed' },
  showOverflowTooltip: { type: Boolean, default: true },
  total: { type: Number, default: null },
  page: { type: Number, default: 1 },
  pageSize: { type: Number, default: 20 },
  pageSizes: { type: Array, default: () => [10, 20, 50] },
  showSizes: { type: Boolean, default: true }
})

const emit = defineEmits(['update:page', 'update:pageSize', 'page-change'])

const pagerLayout = computed(() => (props.showSizes ? 'total, prev, pager, next, sizes' : 'total, prev, pager, next'))
</script>

<style scoped>
.app-table-wrap {
  width: 100%;
  min-width: 0;
}

.app-table {
  width: 100%;
}

.app-table :deep(.el-empty) {
  padding: 28px 0;
}
</style>
