<template>
  <div
    class="org-branch"
    :class="{
      'is-root': node.level === 1,
      'is-only': siblingCount === 1,
      'is-first': index === 0,
      'is-last': index === siblingCount - 1
    }"
  >
    <div class="org-card-wrap">
      <div
        class="org-card"
        :class="{
          'is-root-card': node.level === 1,
          'is-disabled': node.status !== '0',
          'is-dimmed': node._isFilterActive && !node._matched
        }"
      >
        <div class="org-head">
          <span class="org-icon" :class="node.level === 1 ? 'is-root' : 'is-child'">
            <el-icon :size="14">
              <OfficeBuilding v-if="node.level === 1" />
              <FolderOpened v-else-if="hasChildren" />
              <Connection v-else />
            </el-icon>
          </span>

          <div class="org-title-wrap">
            <div class="org-name" :title="node.dept_name">
              <template v-for="(seg, idx) in nameSegments" :key="idx">
                <mark v-if="seg.hit" class="match-mark">{{ seg.text }}</mark>
                <template v-else>{{ seg.text }}</template>
              </template>
            </div>
            <div class="org-sub">
              <span class="mono">#{{ node.dept_id }}</span>
              <span v-if="node.leader">· {{ node.leader }}</span>
            </div>
          </div>

          <span
            class="org-status-dot"
            :class="node.status === '0' ? 'is-ok' : 'is-off'"
            :title="node.status === '0' ? '正常' : '停用'"
          />
        </div>

        <div class="org-metrics">
          <span>
            用户 <strong>{{ node.user_count }}</strong>
            <em v-if="hasChildren && node.totalUserCount !== node.user_count">(共{{ node.totalUserCount }})</em>
          </span>
          <span class="org-sep">·</span>
          <span>
            群 <strong>{{ node.group_count }}</strong>
            <em v-if="hasChildren && node.totalGroupCount !== node.group_count">(共{{ node.totalGroupCount }})</em>
          </span>
        </div>

        <div class="org-actions">
          <el-button link type="primary" size="small" @click="emit('edit', node)">编辑</el-button>
          <el-button link type="success" size="small" @click="emit('add-child', node)">新增下级</el-button>
          <el-button v-if="node.dept_id !== 100" link type="danger" size="small" @click="emit('delete', node)">
            删除
          </el-button>
        </div>
      </div>

      <button
        v-if="hasChildren"
        type="button"
        class="org-toggle"
        :class="{ 'is-collapsed': !isExpanded }"
        :title="isExpanded ? '收起下级' : `展开 ${node.children.length} 个下级`"
        @click="emit('toggle', node.dept_id)"
      >
        {{ isExpanded ? '−' : `+${node.children.length}` }}
      </button>
    </div>

    <div v-if="hasChildren && isExpanded" class="org-children">
      <DeptOrgNode
        v-for="(child, idx) in node.children"
        :key="child.dept_id"
        :node="child"
        :index="idx"
        :sibling-count="node.children.length"
        :expanded-ids="expandedIds"
        :keyword="keyword"
        @toggle="emit('toggle', $event)"
        @add-child="emit('add-child', $event)"
        @edit="emit('edit', $event)"
        @delete="emit('delete', $event)"
      />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { highlightSegments } from '../deptTreeUtils'

defineOptions({ name: 'DeptOrgNode' })

const props = defineProps({
  node: { type: Object, required: true },
  index: { type: Number, default: 0 },
  siblingCount: { type: Number, default: 1 },
  expandedIds: { type: Object, required: true },
  keyword: { type: String, default: '' }
})

const emit = defineEmits(['toggle', 'add-child', 'edit', 'delete'])

const hasChildren = computed(() => Boolean(props.node.children && props.node.children.length > 0))
const isExpanded = computed(() => hasChildren.value && props.expandedIds.has(props.node.dept_id))
const nameSegments = computed(() => highlightSegments(props.node.dept_name, props.keyword))
</script>

<style scoped>
.org-branch {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 10px 0;
}

.org-branch.is-root {
  padding-top: 0;
}

.org-branch:not(.is-root)::before,
.org-branch:not(.is-root)::after {
  content: '';
  position: absolute;
  top: 0;
  height: 24px;
  pointer-events: none;
}

.org-branch:not(.is-root):not(.is-first):not(.is-last)::before {
  right: 50%;
  width: 50%;
  border-top: 1.5px solid #cbd9ee;
}

.org-branch:not(.is-root):not(.is-first):not(.is-last)::after {
  left: 50%;
  width: calc(50% + 1px);
  margin-left: -0.75px;
  border-top: 1.5px solid #cbd9ee;
  border-left: 1.5px solid #cbd9ee;
}

.org-branch:not(.is-root).is-first:not(.is-only)::before {
  display: none;
}

.org-branch:not(.is-root).is-first:not(.is-only)::after {
  left: 50%;
  width: calc(50% + 1px);
  margin-left: -0.75px;
  border-top: 1.5px solid #cbd9ee;
  border-left: 1.5px solid #cbd9ee;
  border-top-left-radius: 8px;
}

.org-branch:not(.is-root).is-last:not(.is-only)::before {
  right: 50%;
  width: calc(50% + 1px);
  margin-right: -0.75px;
  border-top: 1.5px solid #cbd9ee;
  border-right: 1.5px solid #cbd9ee;
  border-top-right-radius: 8px;
}

.org-branch:not(.is-root).is-last:not(.is-only)::after {
  display: none;
}

.org-branch:not(.is-root).is-only::before {
  display: none;
}

.org-branch:not(.is-root).is-only::after {
  left: 50%;
  width: 0;
  margin-left: -0.75px;
  border-left: 1.5px solid #cbd9ee;
}

.org-card-wrap {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.org-card {
  width: 214px;
  background: #ffffff;
  border: 1px solid var(--wxb-border);
  border-top: 3px solid #93c5fd;
  border-radius: 10px;
  box-shadow: 0 2px 10px rgba(29, 99, 237, 0.05);
  overflow: hidden;
  transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;
}

.org-card:hover {
  transform: translateY(-2px);
  border-color: var(--wxb-border-hover);
  box-shadow: 0 6px 18px rgba(29, 99, 237, 0.1);
}

.org-card.is-root-card {
  border-top-color: var(--wxb-primary);
}

.org-card.is-disabled {
  border-top-color: #cbd5e1;
  background: #fafbfc;
}

.org-card.is-dimmed {
  opacity: 0.52;
}

.org-head {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 12px 12px 8px;
}

.org-icon {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.org-icon.is-root {
  background: var(--wxb-primary);
  color: #ffffff;
}

.org-icon.is-child {
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
}

.org-title-wrap {
  flex: 1;
  min-width: 0;
}

.org-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--wxb-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.match-mark {
  background: #fef08a;
  color: #854d0e;
  border-radius: 3px;
  padding: 0 2px;
}

.org-sub {
  font-size: 11px;
  color: var(--wxb-text-muted);
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.org-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.org-status-dot.is-ok {
  background: var(--el-color-success);
}

.org-status-dot.is-off {
  background: #94a3b8;
}

.org-metrics {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin: 0 12px 10px;
  padding: 5px 8px;
  border-radius: 6px;
  background: #f6f9ff;
  font-size: 12px;
  color: var(--wxb-text-secondary);
  font-variant-numeric: tabular-nums;
}

.org-metrics strong {
  color: var(--wxb-text-primary);
  font-weight: 600;
}

.org-metrics em {
  font-style: normal;
  font-size: 11px;
  color: var(--wxb-primary);
  margin-left: 2px;
}

.org-sep {
  color: #cbd5e1;
}

.org-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 8px;
  border-top: 1px solid #eef4fc;
  background: #fafcff;
}

.org-toggle {
  position: relative;
  z-index: 2;
  margin-top: -10px;
  min-width: 24px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  border: 1.5px solid var(--wxb-primary-border);
  background: #ffffff;
  color: var(--wxb-primary);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  transition: all 0.15s ease;
}

.org-toggle:hover,
.org-toggle.is-collapsed {
  background: var(--wxb-primary);
  border-color: var(--wxb-primary);
  color: #ffffff;
}

.org-children {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 24px;
}

.org-children::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 1.5px;
  height: 24px;
  background: #cbd9ee;
}
</style>
