<template>
  <div class="ai-chat-page">
    <div class="ai-chat-shell">
      <aside class="session-sidebar">
        <div class="sidebar-top">
          <el-button type="primary" icon="Plus" style="width: 100%" @click="createNewSession">
            新建对话
          </el-button>
        </div>

        <div v-loading="loadingSessions" class="session-list">
          <div v-if="!loadingSessions && sessions.length === 0" class="session-empty">
            暂无历史对话
          </div>
          <div
            v-for="item in sessions"
            :key="item.id"
            class="session-item"
            :class="{ 'is-active': activeSessionId === item.id }"
            @click="selectSession(item.id)"
          >
            <el-icon class="session-icon"><ChatLineRound /></el-icon>
            <span class="session-title" :title="item.title">{{ item.title || '新对话' }}</span>
            <el-icon
              class="session-del"
              title="删除会话"
              @click.stop="removeSession(item)"
            >
              <Delete />
            </el-icon>
          </div>
        </div>
      </aside>

      <main class="chat-main">
        <AiChatPanel
          ref="chatPanelRef"
          :session-id="activeSessionId"
          @session-created="handleSessionCreated"
          @message-completed="loadSessions"
        />
      </main>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { deleteChatSession, listChatSessions } from '@/api/ai/chat'
import AiChatPanel from './components/AiChatPanel.vue'

const chatPanelRef = ref()
const loadingSessions = ref(false)
const sessions = ref([])
const activeSessionId = ref(null)

onMounted(() => {
  loadSessions()
})

async function loadSessions() {
  loadingSessions.value = true
  try {
    const res = await listChatSessions()
    sessions.value = res?.data || []
  } catch {
    sessions.value = []
  } finally {
    loadingSessions.value = false
  }
}

function createNewSession() {
  activeSessionId.value = null
  chatPanelRef.value?.resetPanel()
}

function selectSession(id) {
  activeSessionId.value = id
}

function handleSessionCreated(newId) {
  activeSessionId.value = newId
  loadSessions()
}

async function removeSession(item) {
  try {
    await ElMessageBox.confirm(`确认删除对话「${item.title || '新对话'}」？`, '删除对话', {
      type: 'warning'
    })
  } catch {
    return
  }
  await deleteChatSession(item.id)
  if (activeSessionId.value === item.id) {
    activeSessionId.value = null
  }
  ElMessage.success('对话已删除')
  loadSessions()
}
</script>

<style scoped>
.ai-chat-page {
  height: calc(100vh - var(--wxb-header-height) - var(--wxb-page-pad) * 2);
  min-height: 520px;
}

.ai-chat-shell {
  display: flex;
  height: 100%;
  background: var(--wxb-bg-surface);
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  box-shadow: var(--wxb-shadow-card);
  overflow: hidden;
}

.session-sidebar {
  width: clamp(216px, 16vw, 260px);
  flex-shrink: 0;
  border-right: 1px solid var(--wxb-border-light);
  display: flex;
  flex-direction: column;
  background: #fafcff;
}

.sidebar-top {
  padding: 14px 12px;
  border-bottom: 1px solid var(--wxb-border-light);
  background: linear-gradient(180deg, #f8fbff 0%, #ffffff 100%);
}

.session-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px;
}

.session-empty {
  text-align: center;
  padding: 36px 12px;
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-muted);
}

.session-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px 9px 12px;
  border-radius: 8px;
  margin-bottom: 3px;
  cursor: pointer;
  color: var(--wxb-text-regular);
  font-size: var(--wxb-font-sm);
  transition: background-color 0.16s ease, color 0.16s ease;
}

.session-item:hover {
  background: var(--wxb-primary-softer);
  color: var(--wxb-primary);
}

.session-item:hover .session-del {
  opacity: 1;
}

.session-item.is-active {
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
  font-weight: 600;
}

.session-item.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 22%;
  bottom: 22%;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--wxb-primary);
}

.session-icon {
  font-size: 14px;
  flex-shrink: 0;
  opacity: 0.8;
}

.session-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.session-del {
  opacity: 0;
  color: var(--wxb-text-muted);
  font-size: 14px;
  flex-shrink: 0;
  transition: opacity 0.15s ease, color 0.15s ease;
}

.session-del:hover {
  color: var(--el-color-danger);
}

.chat-main {
  flex: 1;
  min-width: 0;
  height: 100%;
}

@media (max-width: 768px) {
  .ai-chat-shell {
    flex-direction: column;
  }

  .session-sidebar {
    width: 100%;
    max-height: 180px;
    border-right: none;
    border-bottom: 1px solid var(--wxb-border-light);
  }
}
</style>
