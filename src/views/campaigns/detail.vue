<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-header">
        <div class="page-title">
          <el-button class="back-btn" text circle icon="Back" @click="$router.push('/campaigns')" />
          <span>活动 #{{ id }}</span>
          <template v-if="summary">
            <el-link type="primary" @click="$router.push(`/batches?batch_id=${summary.batch_id}`)">{{ summary.external_batch_id }}</el-link>
            <span class="account-pill">{{ summary.account_label }}</span>
            <StatusTag :map="CAMPAIGN" :code="summary.state" dot size="default" />
            <span v-if="summary.scheduled_at" class="muted mono">定时 {{ summary.scheduled_at }} 开始</span>
          </template>
        </div>
        <div v-if="!readOnly && summary" class="actions">
          <el-button v-if="summary.state === 'RUNNING'" type="warning" plain @click="pause">暂停</el-button>
          <el-button v-if="summary.state === 'PAUSED_OPERATOR' || summary.state === 'PAUSED_RISK'" type="success" plain @click="resume">恢复</el-button>
          <el-button v-if="!CAMPAIGN_FINISHED.includes(summary.state)" type="danger" plain @click="cancel">取消未发</el-button>
        </div>
      </div>
    </el-card>

    <el-alert
      v-if="detail && detail.device_block"
      type="warning"
      :closable="false"
      show-icon
      :title="`手机没就绪，暂不发送：${detail.device_block}`"
    />

    <div v-if="detail" class="stat-grid">
      <el-card shadow="never" class="stat-card">
        <div class="stat-head">
          <span class="stat-title">群访问</span>
          <el-icon class="stat-icon"><ChatLineRound /></el-icon>
        </div>
        <div class="stat-value">
          {{ summary.visit_done }} <span class="stat-total">/ {{ summary.total_visits }}</span>
        </div>
        <div class="stat-line">
          <span>执行中 {{ summary.visit_running }}</span>
          <span>排队 {{ summary.visit_waiting }}</span>
          <span :class="{ 'danger-text': summary.visit_manual > 0 }">待人工 {{ summary.visit_manual }}</span>
          <span v-if="summary.visit_cancelled">已取消 {{ summary.visit_cancelled }}</span>
        </div>
      </el-card>

      <el-card shadow="never" class="stat-card">
        <div class="stat-head">
          <span class="stat-title">发送对</span>
          <el-icon class="stat-icon"><Promotion /></el-icon>
        </div>
        <div class="stat-value">
          {{ summary.pair_sent }} <span class="stat-total">/ {{ summary.total_pairs }}</span>
        </div>
        <div class="stat-line">
          <span>待发 {{ summary.pair_pending }}</span>
          <span>未发出（拦截 / 跳过 / 放弃）{{ summary.pair_blocked }}</span>
          <span :class="{ 'danger-text': summary.pair_manual > 0 }">待人工 {{ summary.pair_manual }}</span>
        </div>
      </el-card>

      <el-card shadow="never" class="stat-card">
        <div class="stat-head">
          <span class="stat-title">节奏</span>
          <el-icon class="stat-icon"><Timer /></el-icon>
        </div>
        <div class="stat-value stat-value-text">
          {{ summary.state === 'RUNNING' ? (summary.pacing_remaining_ms > 0 ? fmtDuration(summary.pacing_remaining_ms) : '现在可以发') : '—' }}
        </div>
        <div class="stat-line">
          <span>本轮已发 {{ pacingState.visits_since_break }} 个群</span>
          <span>再 {{ pacingState.next_break_in }} 个群长休息</span>
        </div>
        <div v-if="pacingState.current_visit" class="stat-line">
          <span>当前：{{ pacingState.current_visit.group_name }}</span>
          <span>{{ label(VISIT, pacingState.current_visit.status) }}</span>
        </div>
      </el-card>

      <el-card shadow="never" class="stat-card">
        <div class="stat-head">
          <span class="stat-title">预计剩余</span>
          <el-icon class="stat-icon"><Clock /></el-icon>
        </div>
        <div class="stat-value stat-value-text">
          {{ estimate.remaining_visits ? `${fmtDuration(estimate.low_ms)} ~ ${fmtDuration(estimate.high_ms)}` : '—' }}
        </div>
        <div class="stat-line">
          <span>还有 {{ estimate.remaining_visits }} 个群 / {{ estimate.remaining_pairs }} 对</span>
        </div>
        <div class="stat-line">
          <span class="cell-inline">
            设备
            <StatusTag
              :text="detail.device_online ? DEVICE_STATUS[pacingState.device_status] || pacingState.device_status : '离线'"
              :type="detail.device_online ? 'success' : 'info'"
              effect="plain"
            />
          </span>
          <span class="cell-inline">
            账号
            <StatusTag :map="ACCOUNT" :code="detail.account_risk_state" effect="plain" />
          </span>
        </div>
      </el-card>
    </div>

    <AppPageCard>
      <el-tabs v-model="tab">
        <el-tab-pane label="群访问" name="visits">
          <div class="toolbar">
            <el-select v-model="visitQuery.status" placeholder="全部状态" clearable class="wxb-field-sm" @change="loadVisits">
              <el-option v-for="(item, key) in VISIT" :key="key" :label="item.text" :value="key" />
            </el-select>
            <el-input
              v-model="visitQuery.keyword"
              placeholder="群名"
              prefix-icon="Search"
              clearable
              class="wxb-field-md"
              @keyup.enter="loadVisits"
              @clear="loadVisits"
            />
            <el-button type="primary" icon="Search" @click="loadVisits">查询</el-button>
          </div>
          <AppTable
            v-model:page="visitQuery.page"
            v-model:page-size="visitQuery.size"
            :data="visits.rows"
            :loading="visits.loading"
            :total="visits.total"
            :show-sizes="false"
            @page-change="loadVisits"
          >
            <el-table-column label="群名" min-width="180" align="center">
              <template #default="{ row }">
                <el-link type="primary" @click="openGroupDetail(row.visit.group_id, row.group_name)">{{ row.group_name }}</el-link>
                <span v-if="row.search_name && row.search_name !== row.group_name" class="muted">（{{ row.search_name }}）</span>
              </template>
            </el-table-column>
            <el-table-column label="状态" min-width="130" align="center" :show-overflow-tooltip="false">
              <template #default="{ row }">
                <StatusTag :map="VISIT" :code="row.visit.status" dot />
              </template>
            </el-table-column>
            <el-table-column label="已发 / 发送对" min-width="130" align="center">
              <template #default="{ row }">{{ row.sent_count }} / {{ row.pair_count }}</template>
            </el-table-column>
            <el-table-column prop="visit.visit_count" label="进群次数" min-width="110" align="center" />
            <el-table-column label="最早开始" min-width="180" align="center">
              <template #default="{ row }">
                <span class="mono" :class="{ muted: !row.visit.not_before_at }">{{ fmtTime(row.visit.not_before_at) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="开始" min-width="180" align="center">
              <template #default="{ row }">
                <span class="mono" :class="{ muted: !row.visit.started_at }">{{ fmtTime(row.visit.started_at) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="结束" min-width="180" align="center">
              <template #default="{ row }">
                <span class="mono" :class="{ muted: !row.visit.finished_at }">{{ fmtTime(row.visit.finished_at) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="说明" min-width="180" align="center">
              <template #default="{ row }">
                <span :class="{ muted: !row.visit.remark }">{{ fmtText(row.visit.remark) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" min-width="140" align="center" fixed="right" :show-overflow-tooltip="false">
              <template #default="{ row }">
                <div class="table-actions">
                  <el-button link type="primary" @click="showDeliveriesOf(row)">发送对</el-button>
                  <el-button link type="primary" @click="showEventsOf({ visitId: row.visit.id })">事件</el-button>
                </div>
              </template>
            </el-table-column>
          </AppTable>
        </el-tab-pane>

        <el-tab-pane label="发送对" name="deliveries">
          <div class="toolbar">
            <el-select v-model="deliveryQuery.status" placeholder="全部状态" clearable class="wxb-field-sm" @change="loadDeliveries">
              <el-option v-for="(item, key) in DELIVERY" :key="key" :label="item.text" :value="key" />
            </el-select>
            <el-input
              v-model="deliveryQuery.keyword"
              placeholder="群名 / 机构"
              prefix-icon="Search"
              clearable
              class="wxb-field-md"
              @keyup.enter="loadDeliveries"
              @clear="loadDeliveries"
            />
            <el-button type="primary" icon="Search" @click="loadDeliveries">查询</el-button>
            <el-button v-if="deliveryQuery.groupId" link type="primary" @click="deliveryQuery.groupId = undefined; loadDeliveries()">
              只看当前群的筛选：清除
            </el-button>
          </div>
          <AppTable
            v-model:page="deliveryQuery.page"
            v-model:page-size="deliveryQuery.size"
            :data="deliveries.rows"
            :loading="deliveries.loading"
            :total="deliveries.total"
            :show-sizes="false"
            @page-change="loadDeliveries"
          >
            <el-table-column label="群" min-width="170" align="center">
              <template #default="{ row }">{{ fmtText(row.delivery.group_name_snapshot) }}</template>
            </el-table-column>
            <el-table-column prop="delivery.pair_order_in_group" label="顺序" min-width="90" align="center" />
            <el-table-column prop="institution_name" label="机构" min-width="150" align="center" />
            <el-table-column label="状态" min-width="150" align="center" :show-overflow-tooltip="false">
              <template #default="{ row }">
                <StatusTag :map="DELIVERY" :code="row.delivery.status" dot />
              </template>
            </el-table-column>
            <el-table-column label="原因" min-width="190" align="center">
              <template #default="{ row }">
                <span :class="{ muted: !row.delivery.last_error_code }">
                  {{ row.delivery.last_error_code ? ERROR[row.delivery.last_error_code] || row.delivery.last_error_code : '—' }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="@ 的人" min-width="140" align="center">
              <template #default="{ row }">
                {{ (row.delivery.mentions_snapshot || []).map((m) => m.name).join('、') || '—' }}
              </template>
            </el-table-column>
            <el-table-column label="文件" min-width="130" align="center">
              <template #default="{ row }">
                {{ row.files.map((f) => `#${f.seq} ${DELIVERY_FILE[f.status] || f.status}`).join('、') || '—' }}
              </template>
            </el-table-column>
            <el-table-column prop="delivery.attempts" label="尝试" min-width="90" align="center" />
            <el-table-column label="人工说明" min-width="150" align="center">
              <template #default="{ row }">
                <span :class="{ muted: !row.delivery.manual_note }">{{ fmtText(row.delivery.manual_note) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" min-width="130" align="center" fixed="right" :show-overflow-tooltip="false">
              <template #default="{ row }">
                <div class="table-actions">
                  <el-button v-if="!readOnly && row.delivery.status !== 'SENT'" link type="warning" @click="openResolve(row)">裁决</el-button>
                  <el-button link type="primary" @click="showEventsOf({ deliveryId: row.delivery.id })">事件</el-button>
                </div>
              </template>
            </el-table-column>
          </AppTable>
        </el-tab-pane>

        <el-tab-pane label="事件时间线" name="events">
          <div class="toolbar">
            <el-select v-model="eventQuery.step" placeholder="全部步骤" clearable filterable class="wxb-field-md" @change="loadEvents">
              <el-option v-for="(text, key) in STEP" :key="key" :label="text" :value="key" />
            </el-select>
            <el-switch v-model="eventQuery.follow" active-text="自动刷新" />
            <el-button v-if="eventQuery.visitId || eventQuery.deliveryId" link type="primary" @click="clearEventFilter">清除筛选</el-button>
            <div class="spacer" />
            <el-button icon="Refresh" @click="loadEvents">刷新</el-button>
          </div>
          <AppTable
            v-model:page="eventQuery.page"
            v-model:page-size="eventQuery.size"
            :data="events.rows"
            :loading="events.loading"
            :total="events.total"
            :show-sizes="false"
            @page-change="loadEvents"
          >
            <el-table-column label="时间" min-width="180" align="center">
              <template #default="{ row }">
                <span class="mono">{{ fmtTime(row.at_server) }}</span>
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
            <el-table-column label="说明" min-width="240" align="center">
              <template #default="{ row }">{{ describe(row) }}</template>
            </el-table-column>
            <el-table-column label="访问 / 发送对" min-width="150" align="center">
              <template #default="{ row }">
                {{ row.visit_id || row.delivery_id ? `${row.visit_id ? `访问 ${row.visit_id}` : ''}${row.delivery_id ? ` 对 ${row.delivery_id}` : ''}` : '—' }}
              </template>
            </el-table-column>
            <el-table-column label="手机时间" min-width="180" align="center">
              <template #default="{ row }">
                <span class="mono" :class="{ muted: !row.at_device }">{{ fmtTime(row.at_device) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" min-width="100" align="center" fixed="right" :show-overflow-tooltip="false">
              <template #default="{ row }">
                <div class="table-actions">
                  <el-button link type="primary" @click="openEventDetail(row)">详情</el-button>
                </div>
              </template>
            </el-table-column>
          </AppTable>
        </el-tab-pane>
      </el-tabs>
    </AppPageCard>

    <AppDialog
      v-model="resolve.visible"
      title="人工裁决"
      size="lg"
      confirm-text="确定"
      :confirm-loading="resolve.saving"
      :confirm-disabled="!resolve.action || !resolve.note.trim()"
      @confirm="submitResolve"
    >
      <template v-if="resolve.row">
        <KeyValueGrid :items="resolveInfoItems" style="margin-bottom: 14px" />
        <el-radio-group v-model="resolve.action" class="resolve-options">
            <el-radio v-for="option in resolveOptions" :key="option.value" :value="option.value" :disabled="option.disabled" border>
            <span class="resolve-title">{{ option.title }}</span>
          </el-radio>
        </el-radio-group>
        <el-input
          v-model="resolve.note"
          type="textarea"
          :rows="3"
          placeholder="请输入裁决说明"
          style="margin-top: 14px"
        />
      </template>
    </AppDialog>

    <GroupDetailDialog
      v-model="groupDetail.visible"
      :group-id="groupDetail.groupId"
      :group-name="groupDetail.groupName"
    />

    <AppDialog
      v-model="eventDetail.visible"
      title="事件详情"
      size="lg"
      :show-footer="false"
      :close-on-click-modal="true"
    >
      <template v-if="eventDetail.row">
        <KeyValueGrid :items="eventDetailItems" style="margin-bottom: 14px" />
        <pre class="mono code-block" style="text-align: left; max-height: 360px; overflow: auto">{{ JSON.stringify(eventDetail.row.detail_json || {}, null, 2) }}</pre>
      </template>
    </AppDialog>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useRoute } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { getCampaign, campaignVisits, campaignDeliveries, campaignEvents, pauseCampaign, resumeCampaign, cancelCampaign, resolveDelivery } from '@/api/campaign'
import { ACCOUNT, CAMPAIGN, DELIVERY, DELIVERY_FILE, ERROR, EVENT_STATE, STEP, VISIT, label, tagType } from '@/constants/labels'
import { fmtDuration, fmtText, fmtTime } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'
import KeyValueGrid from '@/components/common/KeyValueGrid.vue'
import GroupDetailDialog from '@/components/GroupDetailDialog.vue'

const route = useRoute()
const readOnly = computed(() => useUserStore().isReadOnly)
const id = computed(() => Number(route.params.id))
const CAMPAIGN_FINISHED = ['COMPLETED', 'PARTIAL', 'FAILED_SYSTEM', 'CANCELLED']
const DEVICE_STATUS = { IDLE: '在线 · 空闲', BUSY: '在线 · 执行中', PAUSED: '在线 · 已暂停', OFFLINE: '离线', DISABLED: '已停用' }
const TEXT_ALREADY_SENT = ['PARTIAL_TEXT_ONLY', 'FILE_INTENT', 'TEXT_SENT']
const TEXT_NOT_SENT = ['PENDING', 'BLOCKED_PRE_SEND', 'NO_DATA_SKIPPED', 'CANCELLED']

const detail = ref(null)
const summary = computed(() => detail.value?.summary || null)
const pacingState = computed(() => detail.value?.pacing_state || {})
const estimate = computed(() => detail.value?.estimate || { low_ms: 0, high_ms: 0, remaining_visits: 0, remaining_pairs: 0 })
const tab = ref('visits')
const visits = reactive({ rows: [], total: 0, loading: false })
const deliveries = reactive({ rows: [], total: 0, loading: false })
const events = reactive({ rows: [], total: 0, loading: false })
const visitQuery = reactive({ page: 1, size: 20, status: '', keyword: '' })
const deliveryQuery = reactive({ page: 1, size: 20, status: '', keyword: '', groupId: undefined })
const eventQuery = reactive({ page: 1, size: 50, step: '', follow: true, visitId: undefined, deliveryId: undefined })
const resolve = reactive({ visible: false, saving: false, row: null, action: '', note: '' })
const groupDetail = reactive({ visible: false, groupId: null, groupName: '' })
const eventDetail = reactive({ visible: false, row: null })

const eventDetailItems = computed(() => {
  const row = eventDetail.row
  if (!row) return []
  return [
    { key: 'time', label: '时间', value: fmtTime(row.at_server), mono: true },
    { key: 'step', label: '步骤', value: STEP[row.step] || row.step },
    { key: 'state', label: '结果', value: label(EVENT_STATE, row.state), tagType: tagType(EVENT_STATE, row.state), tagEffect: 'plain' },
    { key: 'deviceTime', label: '手机时间', value: fmtTime(row.at_device), mono: true },
    { key: 'desc', label: '说明', value: describe(row) }
  ]
})

function openGroupDetail(groupId, groupName) {
  Object.assign(groupDetail, { visible: true, groupId, groupName })
}

function openEventDetail(row) {
  Object.assign(eventDetail, { visible: true, row })
}
let timer = null
let disposed = false
let ticking = false
let refreshNow = false

const resolveInfoItems = computed(() => {
  if (!resolve.row) return []
  const d = resolve.row.delivery
  return [
    { key: 'pair', label: '群 × 机构', value: `${d.group_name_snapshot} × ${resolve.row.institution_name}` },
    { key: 'status', label: '当前状态', value: label(DELIVERY, d.status), tagType: tagType(DELIVERY, d.status) },
    { key: 'reason', label: '记录的原因', value: d.last_error_code ? ERROR[d.last_error_code] || d.last_error_code : '—' }
  ]
})

async function loadDetail() {
  detail.value = await getCampaign(id.value)
}

async function loadVisits() {
  visits.loading = true
  try {
    const page = await campaignVisits(id.value, {
      page: visitQuery.page,
      size: visitQuery.size,
      status: visitQuery.status || undefined,
      keyword: visitQuery.keyword || undefined
    })
    visits.rows = page.records
    visits.total = page.total
  } finally {
    visits.loading = false
  }
}

async function loadDeliveries() {
  deliveries.loading = true
  try {
    const page = await campaignDeliveries(id.value, {
      page: deliveryQuery.page,
      size: deliveryQuery.size,
      status: deliveryQuery.status || undefined,
      keyword: deliveryQuery.keyword || undefined,
      groupId: deliveryQuery.groupId
    })
    deliveries.rows = page.records
    deliveries.total = page.total
  } finally {
    deliveries.loading = false
  }
}

async function loadEvents() {
  events.loading = true
  try {
    const page = await campaignEvents(id.value, {
      page: eventQuery.page,
      size: eventQuery.size,
      step: eventQuery.step || undefined,
      visitId: eventQuery.visitId,
      deliveryId: eventQuery.deliveryId
    })
    events.rows = page.records
    events.total = page.total
  } finally {
    events.loading = false
  }
}

/** 把事件详情里最要紧的那一句提出来：原因、@ 的人、文字内容、标题这些 */
function describe(row) {
  const detail = row.detail_json || {}
  const parts = []
  if (detail.reason) parts.push(ERROR[detail.reason] || detail.reason)
  if (detail.institution) parts.push(detail.institution)
  if (detail.name) parts.push(`@ ${detail.name}`)
  if (detail.title) parts.push(`标题 ${detail.title}`)
  if (detail.text) parts.push(detail.text)
  if (Array.isArray(detail.mentions) && detail.mentions.length) parts.push(`@ ${detail.mentions.join('、')}`)
  if (detail.group) parts.push(detail.group)
  if (detail.outcome && detail.status) parts.push(`${detail.outcome} → ${label(VISIT, detail.status)}`)
  if (detail.action) parts.push(`裁决 ${detail.action}`)
  if (detail.wait_ms) parts.push(`等 ${fmtDuration(detail.wait_ms)}`)
  if (detail.reject_reason) parts.push(detail.reject_reason)
  if (detail.message) parts.push(detail.message)
  return parts.join(' · ') || '—'
}

function showDeliveriesOf(row) {
  deliveryQuery.groupId = row.visit.group_id
  deliveryQuery.page = 1
  tab.value = 'deliveries'
  loadDeliveries()
}

function showEventsOf(filter) {
  Object.assign(eventQuery, filter, { page: 1 })
  tab.value = 'events'
  loadEvents()
}

function clearEventFilter() {
  Object.assign(eventQuery, { visitId: undefined, deliveryId: undefined, page: 1 })
  loadEvents()
}

async function pause() {
  const { value } = await ElMessageBox.prompt('暂停后手机上正在跑的群会在安全边界停下，恢复后接着发。为什么要暂停？', '暂停活动', {
    inputType: 'textarea',
    inputPlaceholder: '写一句原因，会记进审计',
    inputValidator: (text) => (text && text.trim() ? true : '请写一句原因')
  })
  await pauseCampaign(id.value, value.trim())
  ElMessage.success('已暂停')
  await refresh()
}

async function resume() {
  await resumeCampaign(id.value)
  ElMessage.success('已恢复')
  await refresh()
}

async function cancel() {
  await ElMessageBox.confirm('取消后这个活动里还没发的都不再发了，已经发出去的不动。确定取消？', '取消未发', { type: 'warning' })
  const { value } = await ElMessageBox.prompt('为什么要取消？', '取消原因', {
    inputType: 'textarea',
    inputPlaceholder: '写一句原因，会记进审计',
    inputValidator: (text) => (text && text.trim() ? true : '请写一句原因')
  })
  await cancelCampaign(id.value, value.trim())
  ElMessage.success('已取消')
  await refresh()
}

const resolveOptions = computed(() => resolveOptionsFor(resolve.row))

/** 按当前状态和附件序号列出裁决，后端会锁定访问并重新核对附件状态。 */
function resolveOptionsFor(row) {
  if (!row) return []
  const status = row.delivery.status
  const fileUncertain = status === 'UNCERTAIN' && row.delivery.last_error_code === 'FILE_SEND_UNCERTAIN'
  const textUncertain = status === 'UNCERTAIN' && row.delivery.last_error_code === 'TEXT_SEND_UNCERTAIN'
  const options = [
    { value: 'MARK_SENT', title: '文字和所有附件都已发出', disabled: false },
    { value: 'REQUEUE', title: '文字没发出，文字和文件一起重排', disabled: TEXT_ALREADY_SENT.includes(status) || status === 'UNCERTAIN' && !textUncertain },
    ...(!fileUncertain ? [{ value: 'REQUEUE_FILE', title: '文字已发出，只补发文件', disabled: TEXT_NOT_SENT.includes(status) }] : []),
    { value: 'DISMISS', title: '这一对不再发送', disabled: false }
  ]
  if (fileUncertain) {
    const uncertain = row.files.filter((file) => file.status === 'UNCERTAIN')
    if (uncertain.length === 1) {
      const file = uncertain[0]
        options.push({ value: `REQUEUE_FILE:${file.id}`, title: `文字已发；第 ${file.seq} 个附件未发，补发该附件和后续待发附件`, disabled: false })
      if (row.files.some((item) => item.id !== file.id && item.status === 'PENDING')) {
          options.push({ value: `REQUEUE_REMAINING_FILES:${file.id}`, title: `第 ${file.seq} 个附件已发，只补其余待发附件`, disabled: false })
      }
    }
  }
  return options
}

function openResolve(row) {
  Object.assign(resolve, { visible: true, row, action: '', note: '' })
}

async function submitResolve() {
  resolve.saving = true
  try {
    const [action, fileId] = resolve.action.split(':')
    await resolveDelivery(resolve.row.delivery.id, action, resolve.note.trim(), fileId ? Number(fileId) : undefined)
    resolve.visible = false
    ElMessage.success('已裁决')
    await refresh()
  } finally {
    resolve.saving = false
  }
}

async function refresh() {
  await loadDetail()
  if (tab.value === 'visits') await loadVisits()
  else if (tab.value === 'deliveries') await loadDeliveries()
  else await loadEvents()
}

watch(tab, (name) => {
  if (name === 'visits') loadVisits()
  else if (name === 'deliveries') loadDeliveries()
  else loadEvents()
})

function scheduleTick(delay = null) {
  if (disposed || CAMPAIGN_FINISHED.includes(summary.value?.state)) return
  clearTimeout(timer)
  timer = setTimeout(tick, delay ?? (document.hidden ? 15000 : 5000))
}

async function tick() {
  if (ticking) {
    refreshNow = true
    return
  }
  if (disposed || CAMPAIGN_FINISHED.includes(summary.value?.state)) return
  clearTimeout(timer)
  timer = null
  ticking = true
  try {
    const state = summary.value?.state
    if (state === 'RUNNING' || (tab.value === 'events' && eventQuery.follow)) await refresh()
    else await loadDetail()
  } finally {
    ticking = false
    const immediate = refreshNow
    refreshNow = false
    scheduleTick(immediate ? 0 : null)
  }
}

function onVisibilityChange() {
  if (document.hidden || disposed || CAMPAIGN_FINISHED.includes(summary.value?.state)) return
  if (ticking) {
    refreshNow = true
    return
  }
  scheduleTick(0)
}

onMounted(async () => {
  document.addEventListener('visibilitychange', onVisibilityChange)
  try {
    await loadDetail()
    await loadVisits()
  } finally {
    scheduleTick()
  }
})

onBeforeUnmount(() => {
  disposed = true
  clearTimeout(timer)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
</script>

<style scoped>
.back-btn {
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
}

.account-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 11px;
  border-radius: 999px;
  background: var(--wxb-primary-softer);
  border: 1px solid var(--wxb-primary-border);
  color: #244782;
  font-size: var(--wxb-font-xs);
  font-weight: 500;
}

.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(clamp(200px, 20vw, 260px), 1fr));
  gap: var(--wxb-page-gap);
}

.stat-card {
  position: relative;
  overflow: hidden;
  border-top: 3px solid var(--wxb-primary);
}

.stat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.stat-title {
  font-size: var(--wxb-font-xs);
  font-weight: 600;
  color: var(--wxb-text-secondary);
}

.stat-icon {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
}

.stat-value {
  margin: 8px 0 6px;
  font-size: var(--wxb-font-xl);
  font-weight: 700;
  color: var(--wxb-text-primary);
  line-height: 1.25;
}

.stat-value-text {
  font-size: clamp(18px, 1.45vw, 24px);
}

.stat-total {
  font-size: var(--wxb-font-md);
  font-weight: 500;
  color: var(--wxb-text-muted);
}

.stat-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-secondary);
}

.stat-line + .stat-line {
  margin-top: 5px;
}

.resolve-options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 10px;
  width: 100%;
}

.resolve-options :deep(.el-radio) {
  height: auto;
  margin: 0;
  padding: 12px 14px;
  align-items: flex-start;
  border-radius: var(--wxb-radius-sm);
  border-color: var(--wxb-border);
}

.resolve-options :deep(.el-radio.is-checked) {
  border-color: var(--wxb-primary);
  background: var(--wxb-primary-softer);
}

.resolve-options :deep(.el-radio__label) {
  white-space: normal;
  line-height: 1.5;
}

.resolve-title {
  font-weight: 600;
  color: var(--wxb-text-primary);
}
</style>
