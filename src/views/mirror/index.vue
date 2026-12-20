<template>
  <div class="page">
    <el-card shadow="never">
      <div class="toolbar toolbar-compact">
        <DeviceSelector v-model="deviceId" :devices="devices" />
        <StatusTag
          :text="socketState === 'open' ? '实时通道已连接' : '实时通道断开，自动重连中'"
          :type="socketState === 'open' ? 'success' : 'info'"
          effect="plain"
          dot
        />
        <StatusTag v-if="device && !device.online" text="设备代理离线" type="info" effect="plain" />
        <StatusTag v-if="device && device.status === 'BUSY'" text="跟随任务中" type="warning" />
        <span class="muted meta-note">
          {{ mode === 'chat' ? `当前会话：${chat.title}` : '当前在会话列表' }}{{ updatedAt ? ` · 更新于 ${updatedAt}` : '' }}
        </span>
        <div class="spacer" />
        <el-button :disabled="mode !== 'chat' || readOnly" :loading="busy" @click="send('more')">更早的消息</el-button>
        <el-button :disabled="mode !== 'chat' || readOnly" :loading="busy" @click="send('close')">返回会话列表</el-button>
      </div>
    </el-card>

    <div class="mirror-grid">
      <AppPageCard title="会话">
        <template v-if="sessions.length" #header-extra>
          <span class="muted meta-note">{{ sessions.length }} 个</span>
        </template>
        <div class="sessions">
          <div
            v-for="session in sessions"
            :key="session.name"
            class="session"
            :class="{ active: chat.title && session.name === titleName(chat.title) }"
            @click="open(session)"
          >
            <div class="session-main">
              <div class="session-name">
                <span class="session-title">{{ session.name }}</span>
                <StatusTag v-if="ledgerLoaded && !ledgerGroups.has(session.name)" text="台账外" type="info" effect="plain" />
                <el-badge v-if="session.unread && session.unread !== '0'" :value="session.unread" class="unread" />
              </div>
              <div class="session-summary">{{ session.summary }}</div>
            </div>
            <span class="session-time mono">{{ session.time }}</span>
          </div>
          <el-empty v-if="!sessions.length" description="还没读到会话列表" :image-size="68" />
        </div>
      </AppPageCard>

      <AppPageCard :title="chat.title || '聊天记录'">
        <template #header-extra>
          <span v-if="chat.draft" class="muted meta-note">草稿：{{ chat.draft }}</span>
        </template>
        <div class="chat-box">
          <ChatFeed
            :messages="chat.messages"
            :empty-text="mode === 'chat' ? '正在读取…' : '点左侧一个会话看它的聊天记录'"
            :show-load-older="mode === 'chat'"
            :loading-older="busy"
            :disable-load-older="readOnly"
            @load-older="send('more')"
          />
        </div>
      </AppPageCard>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { mirrorLatest, mirrorSessionListLatest, mirrorCommand } from '@/api/device'
import { listGroups } from '@/api/group'
import { useDevices } from '@/composables/useDevices'
import { createConsoleSocket } from '@/utils/consoleSocket'
import { pollCommand } from '@/utils/command'
import AppPageCard from '@/components/common/AppPageCard.vue'
import DeviceSelector from '@/components/common/DeviceSelector.vue'
import ChatFeed from '@/components/common/ChatFeed.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const readOnly = computed(() => useUserStore().isReadOnly)
const { devices, deviceId, device } = useDevices()
const socketState = ref('closed')
const mode = ref('list')
const busy = ref(false)
const updatedAt = ref('')
const sessions = ref([])
const ledgerGroups = reactive(new Set())
const chat = reactive({ title: '', draft: '', messages: [], pageSig: '' })
const ledgerLoaded = ref(false)
let socket = null
let listSig = ''

/** 群聊标题是“群名(人数)”，去掉人数才是台账里的群名 */
function titleName(title) {
  return String(title).replace(/\(\d+\)$/, '')
}

/**
 * 把一份新的聊天快照并进页面上的消息：上翻拿到的快照把新出现的消息插到最前面；
 * 普通快照按重叠的那条接在后面，重叠点之后的旧内容换成新的；完全对不上就当换了页面，整份替换。
 */
function mergeMessages(current, incoming, older) {
  const keyOf = (m) => `${m.direction}|${m.type}|${m.text || m.file_name || ''}`
  if (!current.length) return incoming
  if (older) {
    const overlap = incoming.findIndex((m) => current.some((c) => keyOf(c) === keyOf(m)))
    return [...(overlap < 0 ? incoming : incoming.slice(0, overlap)), ...current]
  }
  let last = -1
  incoming.forEach((m, i) => {
    if (current.some((c) => keyOf(c) === keyOf(m))) last = i
  })
  if (last < 0) return incoming
  const anchor = keyOf(incoming[last])
  const index = current.findIndex((c) => keyOf(c) === anchor)
  return [...current.slice(0, index + 1), ...incoming.slice(last + 1)]
}

function onText(message) {
  const snapshot = message.snapshot || {}
  const view = snapshot.view || {}
  updatedAt.value = new Date().toLocaleTimeString('zh-CN', { hour12: false })
  if (message.kind === 'mirror_session_list') {
    if (snapshot.page_sig === listSig) return
    listSig = snapshot.page_sig
    sessions.value = view.sessions || []
    mode.value = 'list'
    chat.title = ''
    chat.draft = ''
    return
  }
  if (message.kind !== 'mirror_chat') return
  if (!snapshot.older && snapshot.page_sig === chat.pageSig) return
  const sameChat = chat.title === view.title
  chat.messages = mergeMessages(sameChat ? chat.messages : [], view.messages || [], Boolean(snapshot.older))
  chat.title = view.title || ''
  chat.draft = view.draft || ''
  chat.pageSig = snapshot.page_sig
  mode.value = 'chat'
}

/** 打开会话、上翻、返回都是发给手机的一条命令：代理空闲时才执行，这里拿着命令 id 轮询到出结果 */
async function send(type, sessionKey) {
  busy.value = true
  try {
    const command = await mirrorCommand(deviceId.value, { type, session_key: sessionKey })
    const latest = await pollCommand(command.id, { maxAttempts: 60, intervalMs: 2000 })
    if (latest?.state === 'DONE') return
    if (latest?.state === 'FAILED') {
      ElMessage.warning(`手机上没能完成这个操作：${latest.result?.message || latest.result?.code || '设备代理返回失败'}`)
      return
    }
    ElMessage.warning('手机一直在忙，这个操作还排在队列里，等它空闲后会自动执行')
  } finally {
    busy.value = false
  }
}

/** 传会话的准确显示名，群和个人会话都由手机搜索并回读标题后打开 */
function open(session) {
  if (busy.value || readOnly.value) return
  send('open', session.name)
}

function connect() {
  socket?.close()
  sessions.value = []
  listSig = ''
  Object.assign(chat, { title: '', draft: '', messages: [], pageSig: '' })
  mode.value = 'list'
  if (!deviceId.value) return
  socket = createConsoleSocket(deviceId.value, { onStatus: (state) => (socketState.value = state), onText })
  loadLatest()
}

async function loadLatest() {
  const [sessionList, latest] = await Promise.all([
    mirrorSessionListLatest(deviceId.value),
    mirrorLatest(deviceId.value),
  ])
  if (sessionList) onText({ kind: 'mirror_session_list', snapshot: sessionList })
  if (latest) onText({ kind: `mirror_${latest.type}`, snapshot: latest })
}

/** 拉这个账号台账里的群名，用来在会话列表上标出哪些群不在台账里 */
async function loadLedger(accountId) {
  ledgerGroups.clear()
  ledgerLoaded.value = false
  if (!accountId) return
  const page = await listGroups({ accountId, page: 1, size: 500 })
  page.records.forEach((g) => ledgerGroups.add(g.display_name))
  ledgerLoaded.value = true
}

watch(deviceId, connect, { immediate: true })
watch(() => device.value?.account_id, (accountId) => loadLedger(accountId))

onBeforeUnmount(() => socket?.close())
</script>

<style scoped>
.meta-note {
  font-size: var(--wxb-font-xs);
}

.mirror-grid {
  display: grid;
  grid-template-columns: minmax(260px, 0.56fr) minmax(0, 1.44fr);
  gap: var(--wxb-page-gap);
  align-items: stretch;
}

.sessions {
  height: clamp(440px, 66vh, 720px);
  overflow-y: auto;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  background: #ffffff;
}

.session {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 11px 14px;
  border-bottom: 1px solid var(--wxb-border-light);
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.session:last-child {
  border-bottom: none;
}

.session:hover {
  background: var(--wxb-primary-softer);
}

.session.active {
  background: var(--wxb-primary-soft);
  box-shadow: inset 3px 0 0 var(--wxb-primary);
}

.session-main {
  flex: 1;
  min-width: 0;
}

.session-name {
  font-weight: 600;
  color: var(--wxb-text-primary);
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.session-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.session-summary {
  margin-top: 3px;
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.session-time {
  color: var(--wxb-text-muted);
  white-space: nowrap;
}

.unread {
  vertical-align: middle;
}

.chat-box {
  height: clamp(440px, 66vh, 720px);
}

@media (max-width: 960px) {
  .mirror-grid {
    grid-template-columns: 1fr;
  }

  .sessions,
  .chat-box {
    height: clamp(320px, 46vh, 480px);
  }
}
</style>
