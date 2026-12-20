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
        <StatusTag
          v-if="device"
          :text="device.online ? `在线 · ${device.status === 'IDLE' ? '空闲' : device.status}` : '设备代理离线'"
          :type="device.online ? 'success' : 'info'"
          effect="plain"
        />
        <StatusTag
          v-if="account"
          :text="`账号 ${label(ACCOUNT, account.risk_state)}`"
          :type="tagType(ACCOUNT, account.risk_state)"
          effect="plain"
        />
        <el-tag v-if="campaign" type="primary" effect="plain" size="small" class="campaign-pill">
          <el-link type="primary" @click="$router.push(`/campaigns/${campaign.id}`)">活动 #{{ campaign.id }}</el-link>
          · {{ label(CAMPAIGN, campaign.state) }}
          <template v-if="pacing.waiting"> · 距下一个群 {{ fmtDuration(pacing.remaining_ms) }}</template>
        </el-tag>
        <div class="spacer" />
        <el-button v-if="!readOnly && account && account.risk_state === 'ACTIVE'" type="danger" plain @click="pauseAccount">
          暂停本账号
        </el-button>
        <el-button v-else-if="!readOnly && account && account.risk_state !== 'ACTIVE'" type="success" plain @click="resumeAccount">
          恢复本账号
        </el-button>
      </div>
    </el-card>

    <div class="live-grid">
      <AppPageCard title="微信实时画面" class="panel-card">
        <template #header-extra>
          <span class="muted head-meta">{{ frameText }}</span>
        </template>
        <div class="screen">
          <img v-if="frameUrl" :src="frameUrl" alt="手机画面" />
          <div v-else class="screen-empty">还没有画面</div>
        </div>
      </AppPageCard>

      <AppPageCard title="读到的消息" class="panel-card">
        <template #header-extra>
          <span class="muted head-meta">
            {{ chat.title || (device && device.status === 'BUSY' ? '任务执行中，还没读到聊天页' : '当前不在聊天页') }}
          </span>
        </template>
        <div class="feed-box">
          <ChatFeed :messages="chat.messages" :draft="chat.draft" empty-text="还没读到聊天内容" />
        </div>
      </AppPageCard>
    </div>

    <AppPageCard title="执行轨迹">
      <template #header-extra>
        <span class="muted head-meta">{{ latestProgress ? describe(latestProgress) : '还没有任务进度' }}</span>
      </template>
      <AppTable :data="progress" size="small" max-height="340" empty-text="还没有任务进度">
        <el-table-column label="时间" min-width="180" align="center">
          <template #default="{ row }">
            <span class="mono">{{ fmtTime(row.at) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="步骤" min-width="150" align="center">
          <template #default="{ row }">{{ STEP[row.step] || row.step }}</template>
        </el-table-column>
        <el-table-column label="结果" min-width="130" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :map="EVENT_STATE" :code="row.state" effect="plain" />
          </template>
        </el-table-column>
        <el-table-column label="说明" min-width="260" align="center">
          <template #default="{ row }">{{ describe(row) }}</template>
        </el-table-column>
      </AppTable>
    </AppPageCard>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { allAccounts, changeRiskState } from '@/api/account'
import { frameLatest, liveEvents } from '@/api/device'
import { listCampaigns, getCampaign } from '@/api/campaign'
import { useDevices } from '@/composables/useDevices'
import { createConsoleSocket } from '@/utils/consoleSocket'
import { ACCOUNT, CAMPAIGN, ERROR, EVENT_STATE, STEP, label, tagType } from '@/constants/labels'
import { fmtDuration, fmtTime } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import DeviceSelector from '@/components/common/DeviceSelector.vue'
import ChatFeed from '@/components/common/ChatFeed.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const readOnly = computed(() => useUserStore().isReadOnly)
const { devices, deviceId, device } = useDevices()
const socketState = ref('closed')
const frameUrl = ref('')
const frameAt = ref(0)
const frameTimes = reactive([])
const chat = reactive({ title: '', draft: '', messages: [] })
const progress = ref([])
const accounts = ref([])
const campaign = ref(null)
const pacing = reactive({ waiting: false, remaining_ms: 0 })
let socket = null
let objectUrl = ''
let tickTimer = null
const now = ref(Date.now())

const account = computed(() => accounts.value.find((a) => a.id === device.value?.account_id) || null)
const latestProgress = computed(() => progress.value[0] || null)
const streaming = computed(() => frameTimes.filter((t) => now.value - t < 5000).length)
const frameText = computed(() => {
  if (!frameAt.value) return ''
  const at = new Date(frameAt.value).toLocaleTimeString('zh-CN', { hour12: false })
  if (now.value - frameAt.value > 5000) return `最后一帧 ${at}，已经 ${Math.round((now.value - frameAt.value) / 1000)} 秒没更新`
  return `${at} · 推流中（近 5 秒 ${streaming.value} 帧）`
})

function showFrame(buffer, at) {
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = URL.createObjectURL(new Blob([buffer], { type: 'image/jpeg' }))
  frameUrl.value = objectUrl
  frameAt.value = at
  frameTimes.push(at)
  while (frameTimes.length > 60) frameTimes.shift()
}

function onText(message) {
  if (message.kind === 'mirror_chat') {
    Object.assign(chat, { title: message.snapshot.view?.title || '', draft: message.snapshot.view?.draft || '', messages: message.snapshot.view?.messages || [] })
  } else if (message.kind === 'mirror_session_list') {
    chat.title = ''
    chat.draft = ''
  } else if (message.kind === 'task_progress') {
    pushProgress(message)
  }
}

/** 进度事件按 event_id 去重、按时间新的在上，断线补发和 HTTP 兜底拉回来的同一条不会显示两遍 */
function pushProgress(event) {
  progress.value = [event, ...progress.value.filter((p) => p.event_id !== event.event_id)].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 200)
}

/** 把一条进度事件里最要紧的信息拼成一句话 */
function describe(event) {
  const detail = event.detail || {}
  const parts = []
  if (detail.group) parts.push(`群「${detail.group}」`)
  if (detail.institution) parts.push(detail.institution)
  if (detail.pairs !== undefined) parts.push(`${detail.pairs} 对`)
  if (detail.reason) parts.push(ERROR[detail.reason] || detail.reason)
  if (detail.name) parts.push(`@ ${detail.name}`)
  if (detail.text) parts.push(detail.text)
  if (detail.retry_in_ms) parts.push(`${fmtDuration(detail.retry_in_ms)} 后重试`)
  if (detail.wait_ms) parts.push(`休息 ${fmtDuration(detail.wait_ms)}`)
  if (detail.outcome && detail.status) parts.push(`${detail.outcome} → ${detail.status}`)
  return [STEP[event.step] || event.step, ...parts].join('：')
}

function connect() {
  socket?.close()
  if (!deviceId.value) return
  progress.value = []
  Object.assign(chat, { title: '', draft: '', messages: [] })
  socket = createConsoleSocket(deviceId.value, { onStatus: (state) => (socketState.value = state), onText, onBinary: showFrame })
  loadHistory()
}

/** 页面刚打开还没接上实时通道时，先把缓存的最近事件和最后一帧拿来垫着 */
async function loadHistory() {
  const events = await liveEvents(deviceId.value)
  events.forEach((event) => {
    if (event.kind === 'task_progress') pushProgress(event)
  })
  const response = await frameLatest(deviceId.value)
  if (response.status === 200) showFrame(await response.data.arrayBuffer(), Date.now())
}

async function loadCampaign() {
  if (!account.value) {
    campaign.value = null
    return
  }
  const page = await listCampaigns({ accountId: account.value.id, state: 'RUNNING', page: 1, size: 1 })
  campaign.value = page.records[0] || null
  if (campaign.value) {
    const state = (await getCampaign(campaign.value.id)).pacing_state || {}
    Object.assign(pacing, { waiting: Boolean(state.waiting), remaining_ms: state.remaining_ms || 0 })
  }
}

async function pauseAccount() {
  const { value } = await ElMessageBox.prompt('暂停后这个账号下所有活动都停，手机上正在跑的群会在安全边界停住。为什么要暂停？', '暂停本账号', {
    type: 'warning',
    inputType: 'textarea',
    inputValidator: (text) => (text && text.trim() ? true : '请写一句原因')
  })
  await changeRiskState(account.value.id, { risk_state: 'PAUSED_OPERATOR', reason: value.trim() })
  ElMessage.success('账号已暂停')
  await refreshAccounts()
}

async function resumeAccount() {
  await ElMessageBox.confirm('确认风险已经处理完？恢复后这个账号下被运营暂停的活动会继续跑；风控暂停的活动需要到活动详情里逐个恢复。', '恢复本账号', { type: 'warning' })
  await changeRiskState(account.value.id, { risk_state: 'ACTIVE' })
  ElMessage.success('账号已恢复')
  await refreshAccounts()
}

async function refreshAccounts() {
  accounts.value = await allAccounts()
}

watch(deviceId, connect, { immediate: true })

onMounted(async () => {
  await refreshAccounts()
  tickTimer = setInterval(() => {
    now.value = Date.now()
    loadCampaign()
  }, 5000)
})

onBeforeUnmount(() => {
  socket?.close()
  clearInterval(tickTimer)
  if (objectUrl) URL.revokeObjectURL(objectUrl)
})
</script>

<style scoped>
.live-grid {
  display: grid;
  grid-template-columns: minmax(280px, 0.72fr) minmax(0, 1.28fr);
  gap: var(--wxb-page-gap);
  align-items: stretch;
}

.head-meta {
  font-size: var(--wxb-font-xs);
}

.screen {
  height: clamp(420px, 60vh, 680px);
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(160deg, #0d1b36 0%, #162647 100%);
  border-radius: var(--wxb-radius-md);
  overflow: hidden;
  padding: 8px;
}

.screen img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 6px;
}

.screen-empty {
  color: #cbd5e1;
  text-align: center;
  line-height: 1.8;
  padding: 20px;
}

.feed-box {
  height: clamp(420px, 60vh, 680px);
}

.campaign-pill :deep(.el-link) {
  font-size: inherit;
  vertical-align: baseline;
}

@media (max-width: 960px) {
  .live-grid {
    grid-template-columns: 1fr;
  }

  .screen,
  .feed-box {
    height: clamp(340px, 50vh, 520px);
  }
}
</style>
