<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <el-select v-model="query.state" placeholder="全部状态" clearable class="wxb-field-sm" @change="load">
          <el-option v-for="(item, key) in CAMPAIGN" :key="key" :label="item.text" :value="key" />
        </el-select>
        <el-select v-model="query.accountId" placeholder="全部账号" clearable class="wxb-field-sm" @change="load">
          <el-option v-for="a in accounts" :key="a.id" :label="a.label" :value="a.id" />
        </el-select>
        <el-input
          v-model="query.keyword"
          placeholder="批次号 / 账号"
          prefix-icon="Search"
          clearable
          class="wxb-field-md"
          @keyup.enter="load"
          @clear="load"
        />
        <el-button type="primary" icon="Search" @click="load">查询</el-button>
        <div class="spacer" />
        <el-button icon="Refresh" @click="load">刷新</el-button>
      </template>

      <AppTable
        v-model:page="query.page"
        v-model:page-size="query.size"
        :data="rows"
        :loading="loading"
        :total="total"
        @page-change="load"
      >
        <el-table-column label="活动" min-width="100" align="center">
          <template #default="{ row }">
            <el-link type="primary" @click="$router.push(`/campaigns/${row.id}`)">#{{ row.id }}</el-link>
          </template>
        </el-table-column>
        <el-table-column label="批次号" min-width="190" align="center">
          <template #default="{ row }">
            <el-link type="primary" @click="$router.push(`/batches?batch_id=${row.batch_id}`)">{{ row.external_batch_id }}</el-link>
          </template>
        </el-table-column>
        <el-table-column label="账号" min-width="130" align="center">
          <template #default="{ row }">{{ fmtText(row.account_label) }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="120" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :map="CAMPAIGN" :code="row.state" dot />
          </template>
        </el-table-column>
        <el-table-column label="群访问（完成 / 总数）" min-width="180" align="center">
          <template #default="{ row }">
            <span :class="{ 'danger-text': row.visit_manual > 0 }">{{ row.visit_done }} / {{ row.total_visits }}</span>
            <span v-if="row.visit_manual > 0" class="danger-text">（{{ row.visit_manual }} 待人工）</span>
          </template>
        </el-table-column>
        <el-table-column label="发送对（已发 / 总数）" min-width="180" align="center">
          <template #default="{ row }">
            <span>{{ row.pair_sent }} / {{ row.total_pairs }}</span>
            <span v-if="row.pair_blocked > 0" class="muted">（{{ row.pair_blocked }} 未发出）</span>
          </template>
        </el-table-column>
        <el-table-column label="排队 / 执行中" min-width="130" align="center">
          <template #default="{ row }">{{ row.visit_waiting }} / {{ row.visit_running }}</template>
        </el-table-column>
        <el-table-column label="距下一个群" min-width="130" align="center">
          <template #default="{ row }">
            {{ row.state === 'RUNNING' && row.pacing_remaining_ms > 0 ? fmtDuration(row.pacing_remaining_ms) : '—' }}
          </template>
        </el-table-column>
        <el-table-column label="开始" min-width="180" align="center">
          <template #default="{ row }">
            <span class="mono" :class="{ muted: !row.started_at }">{{ fmtTime(row.started_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="结束" min-width="180" align="center">
          <template #default="{ row }">
            <span class="mono" :class="{ muted: !row.finished_at }">{{ fmtTime(row.finished_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="!readOnly" label="操作" min-width="170" align="center" fixed="right" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button v-if="row.state === 'RUNNING'" link type="warning" @click="pause(row)">暂停</el-button>
              <el-button v-if="row.state === 'PAUSED_OPERATOR' || row.state === 'PAUSED_RISK'" link type="success" @click="resume(row)">恢复</el-button>
              <el-button v-if="!CAMPAIGN_FINISHED.includes(row.state)" link type="danger" @click="cancel(row)">取消未发</el-button>
              <span v-if="CAMPAIGN_FINISHED.includes(row.state)" class="muted">—</span>
            </div>
          </template>
        </el-table-column>
      </AppTable>
    </AppPageCard>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { listCampaigns, pauseCampaign, resumeCampaign, cancelCampaign } from '@/api/campaign'
import { allAccounts } from '@/api/account'
import { CAMPAIGN } from '@/constants/labels'
import { fmtDuration, fmtText, fmtTime } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const readOnly = computed(() => useUserStore().isReadOnly)
const loading = ref(false)
const rows = ref([])
const total = ref(0)
const accounts = ref([])
const query = reactive({ page: 1, size: 20, state: '', accountId: undefined, keyword: '' })
const CAMPAIGN_FINISHED = ['COMPLETED', 'PARTIAL', 'FAILED_SYSTEM', 'CANCELLED']

async function load() {
  loading.value = true
  try {
    const page = await listCampaigns({
      page: query.page,
      size: query.size,
      state: query.state || undefined,
      accountId: query.accountId,
      keyword: query.keyword || undefined
    })
    rows.value = page.records
    total.value = page.total
  } finally {
    loading.value = false
  }
}

async function pause(row) {
  const { value } = await ElMessageBox.prompt('暂停后手机上正在跑的群会在安全边界停下，恢复后接着发。为什么要暂停？', '暂停活动', {
    inputType: 'textarea',
    inputPlaceholder: '写一句原因，会记进审计',
    inputValidator: (text) => (text && text.trim() ? true : '请写一句原因')
  })
  await pauseCampaign(row.id, value.trim())
  ElMessage.success('已暂停')
  await load()
}

async function resume(row) {
  await resumeCampaign(row.id)
  ElMessage.success('已恢复')
  await load()
}

async function cancel(row) {
  await ElMessageBox.confirm(`取消后「${row.external_batch_id}」里还没发的群都不再发了，已经发出去的不动。确定取消？`, '取消未发', { type: 'warning' })
  const { value } = await ElMessageBox.prompt('为什么要取消？', '取消原因', {
    inputType: 'textarea',
    inputValidator: (text) => (text && text.trim() ? true : '请写一句原因')
  })
  await cancelCampaign(row.id, value.trim())
  ElMessage.success('已取消')
  await load()
}

onMounted(async () => {
  await load()
  accounts.value = await allAccounts()
})
</script>
