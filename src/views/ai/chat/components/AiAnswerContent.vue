<template>
  <div class="assistant-text">
    <AnswerBlocks :blocks="answer.main" />
    <el-collapse v-if="answer.supplement.length" v-model="expanded" class="answer-details">
      <el-collapse-item name="supplement">
        <template #title>
          {{ expanded.length ? '收起补充说明' : '展开补充说明' }}
        </template>
        <AnswerBlocks :blocks="answer.supplement" />
      </el-collapse-item>
    </el-collapse>
  </div>
</template>

<script setup>
import { computed, h, ref } from 'vue'
import { formatAnswerInline, parseAnswerContent } from '../answerContent'

const props = defineProps({
  content: { type: String, default: '' },
  streaming: { type: Boolean, default: false },
  hasStructuredTable: { type: Boolean, default: false }
})

const expanded = ref([])
const answer = computed(() => parseAnswerContent(props.content, props.streaming, props.hasStructuredTable))

/** 主答案与补充说明共用安全的标题、列表和正文渲染（不执行 HTML） */
const AnswerBlocks = (blockProps) => {
  const inline = (text) =>
    formatAnswerInline(text).map((segment) => (segment.bold ? h('strong', segment.text) : segment.text))
  return h(
    'div',
    { class: 'answer-blocks' },
    (blockProps.blocks || []).map((block, index) => {
      if (block.type === 'divider') {
        return h('hr', { key: index, class: 'answer-divider' })
      }
      if (block.type === 'ordered' || block.type === 'bullet') {
        return h(
          block.type === 'ordered' ? 'ol' : 'ul',
          { key: index, class: 'answer-list' },
          block.items.map((item, itemIndex) =>
            h('li', { key: itemIndex, value: item.number }, inline(item.text))
          )
        )
      }
      return h(
        block.type === 'heading' ? 'h3' : 'p',
        {
          key: index,
          class: block.type === 'heading' ? 'answer-heading' : 'answer-paragraph'
        },
        inline(block.text)
      )
    })
  )
}
</script>

<style scoped>
.assistant-text {
  font-size: var(--wxb-font-base);
  color: var(--wxb-text-primary);
  line-height: 1.72;
  word-break: break-word;
}

.assistant-text :deep(.answer-heading) {
  margin: 12px 0 6px;
  font-size: var(--wxb-font-md);
  font-weight: 600;
  line-height: 1.55;
  color: var(--wxb-text-primary);
}

.assistant-text :deep(.answer-heading:first-child) {
  margin-top: 0;
}

.assistant-text :deep(.answer-paragraph) {
  margin: 0 0 6px;
}

.assistant-text :deep(.answer-list) {
  margin: 6px 0;
  padding-left: 22px;
}

.assistant-text :deep(.answer-list li) {
  margin-bottom: 4px;
  padding-left: 2px;
}

.assistant-text :deep(ol.answer-list > li) {
  list-style-type: decimal;
}

.assistant-text :deep(ul.answer-list > li) {
  list-style-type: disc;
}

.assistant-text :deep(strong) {
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.assistant-text :deep(.answer-divider) {
  margin: 8px 0;
  border: 0;
  border-top: 1px solid var(--wxb-border-light);
}

.answer-details {
  margin-top: 10px;
  border-top: 1px solid var(--wxb-border-light);
  border-bottom: 0;
}

.answer-details :deep(.el-collapse-item__header) {
  height: 36px;
  line-height: 36px;
  border-bottom: 0;
  background: transparent;
  color: var(--wxb-primary);
  font-size: var(--wxb-font-sm);
  font-weight: 500;
}

.answer-details :deep(.el-collapse-item__wrap) {
  border-bottom: 0;
  background: transparent;
}

.answer-details :deep(.el-collapse-item__content) {
  padding: 2px 0 6px;
  color: inherit;
  font-size: inherit;
  line-height: inherit;
}
</style>
