<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <el-input
          v-model="query.actor"
          placeholder="操作人（系统填 system）"
          prefix-icon="User"
          clearable
          class="wxb-field-md"
          @keyup.enter="load"
          @clear="load"
        />
        <el-select
          v-model="query.action"
          placeholder="全部动作"
          clearable
          filterable
          allow-create
          class="wxb-field-md"
          @change="load"
        >
          <el-option v-for="(text, code) in AUDIT_ACTION" :key="code" :label="text" :value="code" />
        </el-select>
        <el-select v-model="query.targetType" placeholder="全部对象" clearable class="wxb-field-sm" @change="load">
          <el-option v-for="(text, key) in TARGETS" :key="key" :label="text" :value="key" />
        </el-select>
        <el-button type="primary" icon="Search" @click="load">查询</el-button>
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
            <span class="mono">{{ fmtTime(row.created_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作人" min-width="120" align="center">
          <template #default="{ row }">
            <StatusTag v-if="row.actor === 'system'" text="系统" type="info" effect="plain" />
            <span v-else>{{ fmtText(row.actor) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="动作" min-width="150" align="center">
          <template #default="{ row }">
            {{ actionLabel(row.action) }}
          </template>
        </el-table-column>
        <el-table-column label="对象" min-width="160" align="center">
          <template #default="{ row }">
            {{ targetText(row) }}
          </template>
        </el-table-column>
        <el-table-column label="原因" min-width="200" align="center">
          <template #default="{ row }">
            <span :class="{ muted: !row.reason }">{{ fmtText(row.reason) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" min-width="100" align="center" fixed="right" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            </div>
          </template>
        </el-table-column>
      </AppTable>
    </AppPageCard>

    <AppDialog
      v-model="detail.visible"
      title="操作日志详情"
      size="lg"
      :show-footer="false"
      :close-on-click-modal="true"
    >
      <template v-if="detail.row">
        <KeyValueGrid :items="detailItems" style="margin-bottom: 16px" />
        <div class="audit-diff">
          <div class="diff-pane">
            <div class="diff-title">操作前</div>
            <pre class="mono code-block diff-code">{{ pretty(detail.row.before_json) }}</pre>
          </div>
          <div class="diff-pane">
            <div class="diff-title">操作后</div>
            <pre class="mono code-block diff-code">{{ pretty(detail.row.after_json) }}</pre>
          </div>
        </div>
      </template>
    </AppDialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { listAudits } from '@/api/monitor'
import { AUDIT_ACTION } from '@/constants/labels'
import { fmtText, fmtTime } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'
import KeyValueGrid from '@/components/common/KeyValueGrid.vue'

const TARGETS = {
  account: '账号',
  institution: '机构',
  wechat_group: '群',
  group_institution_link: '群 × 机构',
  responsible_contact: '负责人',
  message_template: '文字模板',
  device: '设备',
  ui_profile: '界面适配档',
  pacing_profile: '节奏档',
  report_batch: '批次',
  report_file: '文件',
  device_file: '手机落盘',
  campaign: '活动',
  group_visit: '群访问',
  delivery: '发送对',
  console_user: '控制台用户',
  notify_recipient: '收件人'
}
const loading = ref(false)
const rows = ref([])
const total = ref(0)
const query = reactive({ page: 1, size: 20, actor: '', action: '', targetType: '' })
const detail = reactive({ visible: false, row: null })

const detailItems = computed(() => {
  const row = detail.row
  if (!row) return []
  return [
    { key: 'time', label: '时间', value: fmtTime(row.created_at), mono: true },
    { key: 'actor', label: '操作人', value: row.actor === 'system' ? '系统' : fmtText(row.actor) },
    { key: 'action', label: '动作', value: actionLabel(row.action) },
    { key: 'target', label: '对象', value: targetText(row) },
    { key: 'reason', label: '原因', value: fmtText(row.reason) }
  ]
})

function actionLabel(code) {
  return AUDIT_ACTION[code] || fmtText(code)
}

function targetText(row) {
  const name = TARGETS[row.target_type] || row.target_type || '—'
  return row.target_id ? `${name} #${row.target_id}` : name
}

function openDetail(row) {
  Object.assign(detail, { visible: true, row })
}

async function load() {
  loading.value = true
  try {
    const page = await listAudits({
      page: query.page,
      size: query.size,
      actor: query.actor || undefined,
      action: query.action || undefined,
      targetType: query.targetType || undefined
    })
    rows.value = page.records
    total.value = page.total
  } finally {
    loading.value = false
  }
}

function pretty(value) {
  return value ? JSON.stringify(value, null, 2) : '—'
}

onMounted(load)
</script>

<style scoped>
.audit-diff {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 14px;
}

.diff-pane {
  min-width: 0;
}

.diff-title {
  margin-bottom: 6px;
  font-size: var(--wxb-font-xs);
  font-weight: 600;
  color: var(--wxb-primary-deep);
}

.diff-code {
  text-align: left;
  max-height: 360px;
  overflow: auto;
}
</style>
