<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <el-switch v-model="query.open" active-text="只看未处理" @change="load" />
        <el-select v-model="query.step" placeholder="全部类型" clearable class="wxb-field-md" @change="load">
          <el-option v-for="(text, key) in ALERT_STEPS" :key="key" :label="text" :value="key" />
        </el-select>
        <el-button type="primary" icon="Search" @click="load">查询</el-button>
        <div class="spacer" />
        <div class="open-pill" :class="{ alert: openCount > 0 }">
          <span class="open-dot" />
          <span>未处理 {{ openCount }} 条</span>
        </div>
      </template>

      <AppTable
        v-model:page="query.page"
        v-model:page-size="query.size"
        :data="rows"
        :loading="loading"
        :total="total"
        :page-sizes="[20, 50, 100]"
        @page-change="load"
      >
        <el-table-column label="时间" min-width="180" align="center">
          <template #default="{ row }">
            <span class="mono">{{ fmtTime(row.at_server) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="类型" min-width="140" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :text="STEP[row.step] || row.step" :type="tagType(EVENT_STATE, row.state)" effect="plain" />
          </template>
        </el-table-column>
        <el-table-column label="未处理" min-width="110" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag v-if="row.is_open" text="是" type="danger" dot />
            <span v-else class="muted">已了结</span>
          </template>
        </el-table-column>
        <el-table-column label="群 / 机构" min-width="180" align="center">
          <template #default="{ row }">
            {{ fmtText(row.group_name_snapshot) }}<span v-if="row.institution_name" class="muted"> · {{ row.institution_name }}</span>
          </template>
        </el-table-column>
        <el-table-column label="原因 / 负责人" min-width="200" align="center">
          <template #default="{ row }">
            <span v-if="row.mention_name">@ {{ row.mention_name }}：{{ ERROR[row.reason] || row.reason }}</span>
            <span v-else :class="{ muted: !row.reason }">{{ ERROR[row.reason] || row.reason || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="发送对状态" min-width="150" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag v-if="row.delivery_status" :map="DELIVERY" :code="row.delivery_status" effect="plain" />
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="活动" min-width="110" align="center">
          <template #default="{ row }">
            <el-link v-if="row.campaign_id" type="primary" @click="$router.push(`/campaigns/${row.campaign_id}`)">#{{ row.campaign_id }}</el-link>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
      </AppTable>
    </AppPageCard>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { listAlerts } from '@/api/monitor'
import { DELIVERY, ERROR, EVENT_STATE, STEP, tagType } from '@/constants/labels'
import { fmtText, fmtTime } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const ALERT_STEPS = Object.fromEntries(
  ['SKIP', 'MENTION_SKIPPED', 'TEXT_NOT_SENT', 'TEXT_UNCERTAIN', 'FILE_FAILED', 'FILE_UNCERTAIN', 'RISK_STOP', 'LEASE_EXPIRED', 'ABORTED', 'DEVICE_NOT_READY', 'PRECHECK_FAILED'].map((k) => [k, STEP[k]])
)
const loading = ref(false)
const rows = ref([])
const total = ref(0)
const openCount = ref(0)
const query = reactive({ page: 1, size: 20, open: true, step: '' })

/** 告警直接从事件流水派生；另外单独数一下未处理的总数，方便一眼看出还有多少要跟进 */
async function load() {
  loading.value = true
  try {
    const page = await listAlerts({ page: query.page, size: query.size, open: query.open || undefined, step: query.step || undefined })
    rows.value = page.records
    total.value = page.total
    if (query.open) {
      openCount.value = page.total
    } else {
      const openPage = await listAlerts({ page: 1, size: 1, open: true })
      openCount.value = openPage.total
    }
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.open-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 12px;
  border-radius: 999px;
  background: var(--wxb-primary-softer);
  border: 1px solid var(--wxb-primary-border);
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
  font-weight: 500;
}

.open-pill.alert {
  background: #fef2f2;
  border-color: #fecaca;
  color: #dc2626;
}

.open-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--wxb-text-muted);
}

.open-pill.alert .open-dot {
  background: #ef4444;
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.18);
}
</style>
