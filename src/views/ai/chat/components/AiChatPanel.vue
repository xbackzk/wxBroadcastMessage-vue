<template>
  <div class="ai-chat-panel">
    <div
      ref="messageListRef"
      class="chat-body"
      @scroll.passive="handleBodyScroll"
      @wheel.passive="handleBodyWheel"
    >
      <!-- 空状态 / 欢迎引导 -->
      <div v-if="messages.length === 0 && !loadingMessages" class="empty-welcome">
        <div class="welcome-badge">
          <el-icon :size="20"><MagicStick /></el-icon>
        </div>
        <div class="welcome-title">企业数据 AI 问答</div>
        <div class="welcome-sub">支持检索企业知识库、安装图片视频及白名单业务数据</div>
        <div class="prompt-grid">
          <button
            v-for="(item, idx) in quickPrompts"
            :key="idx"
            type="button"
            class="prompt-chip"
            @click="sendQuickPrompt(item)"
          >
            <el-icon class="prompt-chip-icon"><ChatLineRound /></el-icon>
            <span>{{ item }}</span>
          </button>
        </div>
      </div>

      <!-- 对话消息列表 -->
      <div v-else v-loading="loadingMessages" class="message-flow">
        <div
          v-for="msg in messages"
          :key="msg.localId"
          class="msg-row"
          :class="msg.role === 'user' ? 'is-user' : 'is-assistant'"
        >
          <div v-if="msg.role === 'user'" class="user-msg-wrap">
            <span
              v-if="msg.createdAt"
              class="msg-time user-msg-time mono"
              :title="formatFullTime(msg.createdAt)"
            >
              {{ formatMsgTime(msg.createdAt) }}
            </span>
            <div class="user-bubble">
              <div class="msg-text">{{ msg.content }}</div>
            </div>
            <el-avatar
              :size="34"
              :src="userAvatar"
              :alt="userDisplayName"
              :title="userDisplayName"
              class="user-msg-avatar"
            >
              {{ userInitial }}
            </el-avatar>
          </div>

          <div v-else class="assistant-card">
            <div v-if="msg.streaming && msg.stageText" class="stage-bar">
              <el-icon class="is-loading"><Loading /></el-icon>
              <span>{{ msg.stageText }}</span>
            </div>

            <!-- 结构化查询表格（先于文字流秒出，不暴露任何 SQL） -->
            <div
              v-if="msg.resultTable && msg.resultTable.columns && msg.resultTable.columns.length > 0"
              class="result-table-wrap"
            >
              <div class="table-meta-bar">
                <span class="meta-count">
                  共 {{ msg.resultTable.total || 0 }} 条记录
                  <span v-if="msg.resultTable.truncated" class="muted">
                    （仅展示前 {{ msg.resultTable.rows.length }} 条）
                  </span>
                </span>
                <el-button
                  link
                  type="primary"
                  size="small"
                  icon="Download"
                  :loading="msg.exporting"
                  :disabled="msg.streaming || !msg.id"
                  @click="exportResultTable(msg)"
                >
                  导出 Excel
                </el-button>
              </div>

              <el-table
                :data="msg.resultTable.rows || []"
                size="small"
                border
                stripe
                max-height="320"
                style="width: 100%"
              >
                <el-table-column
                  v-for="col in msg.resultTable.columns"
                  :key="col.key"
                  :prop="col.key"
                  :label="col.label || col.key"
                  align="center"
                  min-width="115"
                  show-overflow-tooltip
                  :formatter="formatResultCell"
                />
              </el-table>
            </div>

            <AiMediaGallery
              v-if="msg.mediaAttachments && msg.mediaAttachments.length > 0"
              :media="msg.mediaAttachments"
            />

            <AiAnswerContent
              v-if="msg.content"
              :content="msg.content"
              :streaming="msg.streaming"
              :has-structured-table="Boolean(msg.resultTable && msg.resultTable.columns && msg.resultTable.columns.length)"
            />

            <div v-if="msg.errorMsg" class="error-banner">
              <el-icon><Warning /></el-icon>
              <span>{{ msg.errorMsg }}</span>
            </div>

            <!-- 知识库参考出处标签 -->
            <div v-if="msg.references && msg.references.length > 0" class="ref-section">
              <span class="ref-label">参考来源：</span>
              <div class="ref-chips">
                <span
                  v-for="(refItem, rIdx) in msg.references"
                  :key="rIdx"
                  class="ref-chip"
                  :title="formatRefLabel(refItem)"
                >
                  <el-icon><Document /></el-icon>
                  <span>{{ formatRefLabel(refItem) }}</span>
                </span>
              </div>
            </div>

            <!-- 底部元信息与反馈 -->
            <div v-if="!msg.streaming && (msg.id || msg.createdAt)" class="assistant-footer">
              <div class="assistant-meta">
                <span
                  v-if="msg.createdAt"
                  class="msg-time mono"
                  :title="formatFullTime(msg.createdAt)"
                >
                  {{ formatMsgTime(msg.createdAt) }}
                </span>
                <span v-if="msg.createdAt && msg.elapsedMs" class="meta-dot">·</span>
                <span v-if="msg.elapsedMs" class="elapsed-tag mono">耗时 {{ formatElapsed(msg.elapsedMs) }}</span>
              </div>
              <div v-if="msg.id" class="feedback-group">
                <el-button
                  link
                  size="small"
                  class="fb-btn"
                  :class="{ 'is-active': msg.feedback === 1 }"
                  @click="handleFeedback(msg, 1)"
                >
                  有用
                </el-button>
                <el-button
                  link
                  size="small"
                  class="fb-btn"
                  :class="{ 'is-active-bad': msg.feedback === -1 }"
                  @click="handleFeedback(msg, -1)"
                >
                  不准确
                </el-button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部输入区 -->
    <div class="chat-composer">
      <div class="composer-box">
        <el-input
          v-model="draftQuestion"
          type="textarea"
          :rows="2"
          :autosize="{ minRows: 2, maxRows: 4 }"
          resize="none"
          placeholder="输入业务数据、知识库或安装媒体问题，如：AD盒的安装图片或视频（Enter 发送，Shift+Enter 换行）"
          @keydown="handleKeyDown"
        />
        <div class="composer-actions">
          <span class="composer-hint">Enter 发送 · Shift + Enter 换行</span>
          <div class="action-btns">
            <el-button
              v-if="streaming"
              type="warning"
              plain
              icon="VideoPause"
              @click="stopStreaming"
            >
              停止生成
            </el-button>
            <el-button
              v-else
              type="primary"
              icon="Promotion"
              :disabled="!draftQuestion.trim()"
              @click="handleSend"
            >
              发送
            </el-button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { exportChatTable, listChatMessages, streamAiChat, submitChatFeedback } from '@/api/ai/chat'
import defaultAvatar from '@/assets/default-avatar.jpg'
import AiAnswerContent from './AiAnswerContent.vue'
import AiMediaGallery from './AiMediaGallery.vue'

const props = defineProps({
  sessionId: { type: Number, default: null }
})

const emit = defineEmits(['session-created', 'message-completed'])

const userStore = useUserStore()
const userInfo = computed(() => userStore.userInfo)
const userAvatar = computed(
  () => userInfo.value?.avatar || userInfo.value?.avatar_url || userInfo.value?.avatarUrl || defaultAvatar
)
const userDisplayName = computed(
  () => userInfo.value?.display_name || userInfo.value?.displayName || userInfo.value?.username || '当前用户'
)
const userInitial = computed(() => String(userDisplayName.value).trim().slice(0, 1).toUpperCase())

const messageListRef = ref()
const loadingMessages = ref(false)
const streaming = ref(false)
const draftQuestion = ref('')
const messages = ref([])

const quickPrompts = [
  '查一下本月的发货单，按发货日期倒序取前10条',
  '按客户汇总统计本月的业务金额与单据数量',
  '公司资料或制度文件里关于异常处理的规定是什么？',
  '查询最近单据关联的产品套装或设备明细'
]

let abortController = null
let localSeq = 1
let skipNextSessionWatch = false
let autoScrollEnabled = true
let lastScrollTop = 0

watch(
  () => props.sessionId,
  (newVal) => {
    if (skipNextSessionWatch) {
      skipNextSessionWatch = false
      return
    }
    abortCurrentStream()
    if (!newVal) {
      messages.value = []
      return
    }
    loadHistory(newVal)
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  abortCurrentStream()
})

function formatResultCell(row, column, cellValue) {
  if (typeof cellValue !== 'string') return cellValue
  const iso = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/.exec(
    cellValue.trim()
  )
  return iso ? `${iso[1]} ${iso[2]}` : cellValue
}

function resetPanel() {
  abortCurrentStream()
  messages.value = []
  draftQuestion.value = ''
  autoScrollEnabled = true
  lastScrollTop = 0
}

async function loadHistory(sid) {
  loadingMessages.value = true
  try {
    const res = await listChatMessages(sid)
    const list = res?.data || []
    messages.value = list.map((item) =>
      reactive({
        localId: `db_${item.id}`,
        id: item.id,
        role: item.role,
        content: item.content || '',
        createdAt: item.createdAt || item.created_at || item.createTime || null,
        resultTable: parseJsonSafe(item.resultTableJson, null),
        references: uniqueDocumentReferences(parseJsonSafe(item.referencesJson, [])),
        mediaAttachments: Array.isArray(item.mediaAttachments) ? item.mediaAttachments : [],
        elapsedMs: item.elapsedMs || 0,
        feedback: item.feedback || 0,
        streaming: false,
        stageText: '',
        errorMsg: item.execStatus === 'FAILED' ? item.content : '',
        exporting: false
      })
    )
    scrollToBottom(true)
  } catch {
    messages.value = []
  } finally {
    loadingMessages.value = false
  }
}

function sendQuickPrompt(text) {
  if (streaming.value) return
  draftQuestion.value = text
  handleSend()
}

function handleKeyDown(e) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    handleSend()
  }
}

async function handleSend() {
  const question = (draftQuestion.value || '').trim()
  if (!question || streaming.value) return
  draftQuestion.value = ''

  const nowIso = new Date().toISOString()
  const userMsg = reactive({
    localId: `u_${localSeq++}`,
    id: null,
    role: 'user',
    content: question,
    createdAt: nowIso
  })
  const assistantMsg = reactive({
    localId: `a_${localSeq++}`,
    id: null,
    role: 'assistant',
    content: '',
    createdAt: null,
    resultTable: null,
    references: [],
    mediaAttachments: [],
    elapsedMs: 0,
    feedback: 0,
    streaming: true,
    stageText: '正在连接服务并进入查询队列...',
    errorMsg: '',
    exporting: false
  })
  messages.value.push(userMsg, assistantMsg)
  scrollToBottom(true)

  streaming.value = true
  abortController = typeof AbortController !== 'undefined' ? new AbortController() : null

  await streamAiChat({
    payload: {
      sessionId: props.sessionId || null,
      question
    },
    signal: abortController ? abortController.signal : undefined,
    onEvent: (eventName, payload) => {
      handleSseEvent(assistantMsg, eventName, payload)
    },
    onError: (errMsg) => {
      assistantMsg.streaming = false
      assistantMsg.stageText = ''
      assistantMsg.errorMsg = errMsg || '请求中断'
      if (!assistantMsg.createdAt) assistantMsg.createdAt = new Date().toISOString()
      streaming.value = false
      scrollToBottom()
    }
  })

  if (assistantMsg.streaming) {
    assistantMsg.streaming = false
    assistantMsg.stageText = ''
  }
  streaming.value = false
  abortController = null
}

function handleSseEvent(targetMsg, eventName, payload) {
  if (eventName === 'init' && payload) {
    if (payload.messageId) targetMsg.id = payload.messageId
    if (payload.sessionId && payload.sessionId !== props.sessionId) {
      skipNextSessionWatch = true
      emit('session-created', payload.sessionId)
    }
  } else if (eventName === 'stage' && payload) {
    targetMsg.stageText = payload.message || ''
  } else if (eventName === 'table' && payload) {
    targetMsg.resultTable = {
      columns: payload.columns || [],
      rows: payload.rows || [],
      total: payload.total || 0,
      truncated: !!payload.truncated
    }
    scrollToBottom()
  } else if (eventName === 'references' && payload) {
    targetMsg.references = uniqueDocumentReferences(payload.references || [])
    scrollToBottom()
  } else if (eventName === 'media' && payload) {
    targetMsg.mediaAttachments = Array.isArray(payload.media) ? payload.media : []
    scrollToBottom()
  } else if (eventName === 'delta' && payload) {
    targetMsg.stageText = ''
    targetMsg.content += payload.content || ''
    scrollToBottom()
  } else if (eventName === 'error' && payload) {
    targetMsg.streaming = false
    targetMsg.stageText = ''
    targetMsg.errorMsg = payload.message || '查询失败'
    if (!targetMsg.createdAt) targetMsg.createdAt = new Date().toISOString()
    streaming.value = false
  } else if (eventName === 'done' && payload) {
    targetMsg.streaming = false
    targetMsg.stageText = ''
    if (payload.messageId) targetMsg.id = payload.messageId
    if (payload.elapsedMs) targetMsg.elapsedMs = payload.elapsedMs
    targetMsg.createdAt = payload.createdAt || new Date().toISOString()
    streaming.value = false
    emit('message-completed')
  }
}

async function exportResultTable(msg) {
  if (!msg || !msg.id || msg.streaming || msg.exporting) return
  msg.exporting = true
  try {
    const result = await exportChatTable(msg.id)
    const url = URL.createObjectURL(result.blob)
    const link = document.createElement('a')
    link.href = url
    link.download = result.filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    ElMessage.success('Excel 已导出')
  } catch (error) {
    ElMessage.error(error?.message || '导出失败')
  } finally {
    msg.exporting = false
  }
}

function stopStreaming() {
  abortCurrentStream()
  ElMessage.info('已停止当前生成')
}

function abortCurrentStream() {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
  streaming.value = false
  messages.value.forEach((msg) => {
    if (msg.streaming) {
      msg.streaming = false
      msg.stageText = ''
    }
  })
}

async function handleFeedback(msg, val) {
  if (!msg.id) return
  const nextVal = msg.feedback === val ? 0 : val
  try {
    await submitChatFeedback({
      messageId: msg.id,
      feedback: nextVal
    })
    msg.feedback = nextVal
  } catch {
    // 拦截器已提示
  }
}

function parseJsonSafe(raw, fallback) {
  if (!raw) return fallback
  try {
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

function uniqueDocumentReferences(references) {
  const seen = new Set()
  return (references || []).filter((refItem) => {
    const key = refItem.docTitle || refItem.docId
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function formatRefLabel(refItem) {
  if (!refItem) return ''
  return refItem.docTitle ? `《${refItem.docTitle}》` : '知识文档'
}

function formatElapsed(ms) {
  if (!ms || ms < 1000) return `${ms || 0}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

function parseMsgDate(value) {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === 'number') {
    const ms = value < 1e12 ? value * 1000 : value
    const d = new Date(ms)
    return Number.isNaN(d.getTime()) ? null : d
  }
  const str = String(value).trim()
  if (!str) return null
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(str) ? str.replace(' ', 'T') : str
  const d = new Date(normalized)
  return Number.isNaN(d.getTime()) ? null : d
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

function formatFullTime(value) {
  const d = parseMsgDate(value)
  if (!d) return typeof value === 'string' ? value : ''
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}

function formatMsgTime(value) {
  const d = parseMsgDate(value)
  if (!d) return typeof value === 'string' ? value : ''
  const now = new Date()
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  const sameYear = d.getFullYear() === now.getFullYear()
  const sameDay = sameYear && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  if (sameDay) return hm
  const md = `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
  return sameYear ? `${md} ${hm}` : `${d.getFullYear()}-${md} ${hm}`
}

function handleBodyWheel(e) {
  if (e && e.deltaY < 0) {
    autoScrollEnabled = false
  }
}

function handleBodyScroll() {
  const el = messageListRef.value
  if (!el) return
  const currentTop = el.scrollTop
  const distToBottom = el.scrollHeight - currentTop - el.clientHeight
  if (currentTop < lastScrollTop - 2) {
    autoScrollEnabled = false
  } else if (!autoScrollEnabled && distToBottom <= 24 && currentTop > lastScrollTop) {
    autoScrollEnabled = true
  }
  lastScrollTop = currentTop
}

function scrollToBottom(force = false) {
  if (force) {
    autoScrollEnabled = true
  } else if (!autoScrollEnabled) {
    return
  }
  nextTick(() => {
    if (!force && !autoScrollEnabled) return
    const el = messageListRef.value
    if (el) {
      el.scrollTop = el.scrollHeight
      lastScrollTop = el.scrollTop
    }
  })
}

defineExpose({ resetPanel })
</script>

<style scoped>
.ai-chat-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #ffffff;
}

.chat-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: clamp(16px, 1.8vw, 26px);
  background: linear-gradient(180deg, #fafcff 0%, #ffffff 36%);
}

.empty-welcome {
  max-width: 740px;
  margin: clamp(32px, 6vh, 72px) auto 0;
  text-align: center;
}

.welcome-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: linear-gradient(135deg, #edf4ff 0%, #dbeafe 100%);
  border: 1px solid var(--wxb-primary-border);
  color: var(--wxb-primary);
  margin-bottom: 14px;
  box-shadow: 0 4px 12px rgba(29, 99, 237, 0.12);
}

.welcome-title {
  font-size: var(--wxb-font-xl);
  font-weight: 700;
  color: var(--wxb-text-primary);
}

.welcome-sub {
  margin-top: 6px;
  font-size: var(--wxb-font-sm);
  color: var(--wxb-text-secondary);
}

.prompt-grid {
  margin-top: 24px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.prompt-chip {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  text-align: left;
  padding: 13px 15px;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  background: var(--wxb-bg-subtle);
  color: var(--wxb-text-regular);
  font-size: var(--wxb-font-sm);
  line-height: 1.5;
  cursor: pointer;
  transition: all 0.16s ease;
}

.prompt-chip-icon {
  margin-top: 3px;
  color: var(--wxb-primary);
  flex-shrink: 0;
}

.prompt-chip:hover {
  border-color: var(--wxb-primary-border);
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary-deep);
  box-shadow: var(--wxb-shadow-card);
}

.message-flow {
  max-width: 980px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.msg-row {
  display: flex;
}

.msg-row.is-user {
  justify-content: flex-end;
}

.msg-row.is-assistant {
  justify-content: flex-start;
}

.user-msg-wrap {
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  gap: 10px;
  max-width: 84%;
}

.user-msg-time {
  align-self: flex-end;
  margin-bottom: 4px;
  white-space: nowrap;
  flex-shrink: 0;
}

.user-bubble {
  min-width: 0;
  padding: 10px 15px;
  border-radius: 12px 4px 12px 12px;
  background: linear-gradient(135deg, #276ef1 0%, #1d63ed 100%);
  color: #ffffff;
  font-size: var(--wxb-font-base);
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
  box-shadow: 0 3px 10px rgba(29, 99, 237, 0.22);
}

.user-msg-avatar {
  flex-shrink: 0;
  margin-top: 2px;
  border: 1.5px solid var(--wxb-primary-border);
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 2px 6px rgba(29, 99, 237, 0.12);
}

.msg-time {
  font-size: 11px;
  color: var(--wxb-text-muted);
  font-variant-numeric: tabular-nums;
}

.assistant-card {
  width: 100%;
  padding: 15px 18px;
  border-radius: var(--wxb-radius-md);
  border: 1px solid var(--wxb-border-light);
  background: #f9fbff;
  box-shadow: var(--wxb-shadow-card);
}

.stage-bar {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--wxb-font-sm);
  color: var(--wxb-primary);
  font-weight: 500;
  margin-bottom: 8px;
}

.result-table-wrap {
  margin-bottom: 12px;
  background: #ffffff;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-sm);
  padding: 10px 12px;
}

.table-meta-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-secondary);
}

.meta-count {
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.error-banner {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  padding: 7px 10px;
  border-radius: var(--wxb-radius-sm);
  background: #fef2f2;
  border: 1px solid #fecaca;
  font-size: var(--wxb-font-sm);
  color: var(--el-color-danger);
}

.ref-section {
  margin-top: 10px;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  flex-wrap: wrap;
}

.ref-label {
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-secondary);
  line-height: 24px;
  flex-shrink: 0;
}

.ref-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ref-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 280px;
  padding: 3px 10px;
  border-radius: 6px;
  border: 1px solid var(--wxb-primary-border);
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
  font-size: var(--wxb-font-xs);
}

.ref-chip span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.assistant-footer {
  margin-top: 12px;
  padding-top: 8px;
  border-top: 1px solid var(--wxb-border-light);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.assistant-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.meta-dot {
  color: var(--wxb-text-muted);
  font-size: 12px;
}

.elapsed-tag {
  color: var(--wxb-text-muted);
}

.feedback-group {
  display: inline-flex;
  gap: 10px;
}

.fb-btn {
  color: var(--wxb-text-muted);
  padding: 0 4px;
}

.fb-btn.is-active {
  color: var(--wxb-primary);
  font-weight: 600;
}

.fb-btn.is-active-bad {
  color: var(--el-color-danger);
  font-weight: 600;
}

.chat-composer {
  border-top: 1px solid var(--wxb-border-light);
  padding: 12px clamp(16px, 1.8vw, 26px) 16px;
  background: #ffffff;
}

.composer-box {
  max-width: 980px;
  margin: 0 auto;
  border: 1px solid var(--wxb-border);
  border-radius: var(--wxb-radius-md);
  padding: 10px 12px;
  background: #ffffff;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.composer-box:focus-within {
  border-color: var(--wxb-primary);
  box-shadow: var(--wxb-shadow-focus);
}

.composer-box :deep(.el-textarea__inner) {
  border: none !important;
  box-shadow: none !important;
  padding: 0;
  font-size: var(--wxb-font-base);
  background: transparent;
}

.composer-actions {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.composer-hint {
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-muted);
}

.action-btns {
  display: flex;
  gap: 8px;
}

@media (max-width: 680px) {
  .prompt-grid {
    grid-template-columns: 1fr;
  }

  .user-msg-wrap {
    max-width: 100%;
  }

  .composer-hint {
    display: none;
  }
}
</style>
