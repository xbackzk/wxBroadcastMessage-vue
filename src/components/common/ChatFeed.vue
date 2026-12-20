<template>
  <div class="chat-feed-wrap">
    <div v-if="draft" class="chat-draft">
      <el-icon class="draft-icon"><EditPen /></el-icon>
      <span>输入框草稿：{{ draft }}</span>
    </div>

    <div class="chat-feed">
      <div v-if="showLoadOlder" class="load-older">
        <el-button link type="primary" :disabled="disableLoadOlder" :loading="loadingOlder" @click="emit('load-older')">
          更早的消息
        </el-button>
      </div>

      <div v-if="!messages.length" class="chat-empty">
        <el-empty :description="emptyText" :image-size="68" />
      </div>

      <div v-for="(message, index) in messages" :key="index" class="msg" :class="message.direction === 'OUT' ? 'out' : 'in'">
        <template v-if="message.type === 'time'">
          <span class="bubble time">{{ message.text }}</span>
        </template>
        <template v-else>
          <span class="sender">{{ message.sender }}</span>
          <span class="bubble" :class="{ file: message.type === 'file' }">
            <el-icon v-if="message.type === 'file'" class="file-icon"><Document /></el-icon>
            <span>{{ message.type === 'file' ? `${message.file_name}${message.file_size ? `（${message.file_size}）` : ''}` : message.text }}</span>
          </span>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  messages: { type: Array, default: () => [] },
  draft: { type: String, default: '' },
  emptyText: { type: String, default: '暂无消息' },
  showLoadOlder: { type: Boolean, default: false },
  loadingOlder: { type: Boolean, default: false },
  disableLoadOlder: { type: Boolean, default: false }
})

const emit = defineEmits(['load-older'])
</script>

<style scoped>
.chat-feed-wrap {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.chat-draft {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  margin-bottom: 10px;
  background: var(--wxb-primary-softer);
  border: 1px solid var(--wxb-primary-border);
  border-radius: var(--wxb-radius-sm);
  color: #1e4280;
  font-size: var(--wxb-font-sm);
}

.draft-icon {
  color: var(--wxb-primary);
  flex-shrink: 0;
}

.chat-feed {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: clamp(10px, 1vw, 14px);
  background: #f8fbff;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
}

.load-older {
  text-align: center;
  margin-bottom: 10px;
}

.chat-empty {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 220px;
}

.msg {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  margin-bottom: 12px;
}

.msg.out {
  flex-direction: row-reverse;
}

.sender {
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-secondary);
  white-space: nowrap;
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bubble {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: min(74%, 520px);
  padding: 8px 12px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid var(--wxb-border-light);
  color: var(--wxb-text-primary);
  line-height: 1.55;
  word-break: break-word;
  box-shadow: 0 1px 2px rgba(15, 58, 141, 0.04);
}

.msg.out .bubble {
  background: linear-gradient(135deg, #e5f0ff 0%, #d8e8ff 100%);
  border-color: #bfd7fe;
  color: #122f66;
}

.bubble.file {
  font-weight: 500;
}

.file-icon {
  color: var(--wxb-primary);
  font-size: 16px;
  flex-shrink: 0;
}

.bubble.time {
  margin: 4px auto;
  padding: 2px 10px;
  background: rgba(29, 99, 237, 0.06);
  border: none;
  box-shadow: none;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
  border-radius: 999px;
}
</style>
