<template>
  <div class="page">
    <AppPageCard>
      <template #toolbar>
        <el-select v-model="query.state" placeholder="全部状态" clearable class="wxb-field-sm" @change="load">
          <el-option v-for="(item, key) in BATCH" :key="key" :label="item.text" :value="key" />
        </el-select>
        <el-button type="primary" icon="Search" @click="load">查询</el-button>
        <div class="spacer" />
        <el-button v-if="!readOnly" icon="Upload" @click="openManifest">导入 manifest</el-button>
        <el-button v-if="!readOnly" type="primary" icon="Plus" @click="openCreate">新建批次</el-button>
      </template>

      <AppTable :data="rows" :loading="loading">
        <el-table-column label="批次号" min-width="200" align="center">
          <template #default="{ row }">
            <el-link type="primary" @click="openDetail(row)">{{ row.external_batch_id }}</el-link>
          </template>
        </el-table-column>
        <el-table-column label="业务日期" min-width="130" align="center">
          <template #default="{ row }">
            <span class="mono">{{ fmtText(row.business_date) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="定时开始" min-width="180" align="center">
          <template #default="{ row }">
            <span class="mono" :class="{ muted: !row.scheduled_at }">{{ fmtTime(row.scheduled_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="110" align="center" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <StatusTag :map="BATCH" :code="row.state" dot />
          </template>
        </el-table-column>
        <el-table-column label="机构" min-width="90" align="center">
          <template #default="{ row }">{{ row.document_count }}</template>
        </el-table-column>
        <el-table-column label="文件就绪的机构" min-width="140" align="center">
          <template #default="{ row }">
            <span :class="{ 'danger-text': row.ready_count < row.document_count }">
              {{ row.ready_count }} / {{ row.document_count }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="已校验文件" min-width="110" align="center">
          <template #default="{ row }">{{ row.verified_file_count }}</template>
        </el-table-column>
        <el-table-column label="节奏档" min-width="140" align="center">
          <template #default="{ row }">
            <span class="mono">{{ fmtText(row.pacing_profile_code) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="创建人" min-width="110" align="center">
          <template #default="{ row }">{{ fmtText(row.created_by) }}</template>
        </el-table-column>
        <el-table-column label="封存时间" min-width="180" align="center">
          <template #default="{ row }">
            <span class="mono" :class="{ muted: !row.sealed_at }">{{ fmtTime(row.sealed_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" min-width="180" align="center" fixed="right" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button v-if="!readOnly" link type="warning" @click="openSchedule(row)">定时</el-button>
              <el-button v-if="!readOnly && row.state === 'RECEIVING'" link type="success" @click="seal(row)">封存</el-button>
            </div>
          </template>
        </el-table-column>
      </AppTable>
    </AppPageCard>

    <AppDialog
      v-model="create.visible"
      title="新建批次"
      size="md"
      confirm-text="保存并去传文件"
      :confirm-loading="saving"
      @confirm="submitCreate"
      @closed="createFormRef?.clearValidate()"
    >
      <el-form ref="createFormRef" :model="createForm" :rules="createRules" label-width="auto">
        <el-form-item label="批次号" prop="external_batch_id">
          <el-input v-model="createForm.external_batch_id" placeholder="如 20261219-JX-001，会成为手机上的目录名" />
        </el-form-item>
        <el-form-item label="业务日期" prop="business_date">
          <el-date-picker v-model="createForm.business_date" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="节奏档" prop="pacing_profile_code">
          <el-select v-model="createForm.pacing_profile_code" style="width: 100%">
            <el-option v-for="p in pacingProfiles" :key="p.code" :label="`${p.code} v${p.version}`" :value="p.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="createForm.remark" type="textarea" :rows="2" placeholder="可选" />
        </el-form-item>
      </el-form>
    </AppDialog>

    <AppDialog
      v-model="schedule.visible"
      title="定时开始"
      size="sm"
      cancel-text="关闭"
      confirm-text="保存"
      :confirm-loading="saving"
      @confirm="submitSchedule"
    >
      <el-date-picker
        v-model="schedule.startAt"
        type="datetime"
        value-format="YYYY-MM-DD HH:mm:ss"
        placeholder="选一个将来的时间"
        style="width: 100%"
      />
      <template #footer-left>
        <el-button v-if="schedule.row && schedule.row.scheduled_at" type="danger" plain :loading="saving" @click="unschedule">
          取消定时
        </el-button>
      </template>
    </AppDialog>

    <AppDialog
      v-model="manifest.visible"
      title="导入 manifest"
      size="lg"
      confirm-text="导入"
      :confirm-loading="saving"
      @confirm="submitManifest"
    >
      <el-input
        v-model="manifest.text"
        type="textarea"
        :rows="14"
        class="mono"
        placeholder='{"external_batch_id":"...","business_date":"...","institutions":[...]}'
      />
    </AppDialog>

    <el-drawer
      v-model="detail.visible"
      :title="detail.batch ? `批次 ${detail.batch.external_batch_id}` : '批次详情'"
      size="min(94vw, clamp(680px, 74vw, 1140px))"
    >
      <template v-if="detail.batch">
        <div class="drawer-summary">
          <StatusTag :map="BATCH" :code="detail.batch.state" dot size="default" />
          <span class="summary-chip">业务日期 {{ detail.batch.business_date }}</span>
          <span class="summary-chip mono">节奏档 {{ detail.batch.pacing_profile_code }}</span>
          <div class="spacer" />
          <el-button v-if="!readOnly && detail.batch.state === 'RECEIVING'" type="success" @click="seal(detail.batch)">
            封存并开始发送
          </el-button>
        </div>

        <AppTable :data="detail.documents" empty-text="还没有登记机构报告" style="margin-bottom: 18px">
          <el-table-column type="expand">
            <template #default="{ row }">
              <div class="expansion">
                <div v-if="!row.files.length" class="muted">这个机构还没有登记文件</div>
                <div v-for="file in row.files" :key="file.id" class="file-row">
                  <div class="mono file-name">{{ file.publish_name }}</div>
                  <div class="file-meta">
                    <span class="muted">{{ fmtBytes(file.size_bytes) }} · sha {{ shortSha(file.sha256) }}</span>
                    <StatusTag :map="REPORT_FILE" :code="file.state" effect="plain" />
                  </div>
                  <el-upload
                    v-if="!readOnly && file.state === 'REGISTERED'"
                    :auto-upload="false"
                    :show-file-list="false"
                    accept=".xls,.xlsx"
                    :on-change="({ raw }) => uploadRegistered(file, raw)"
                  >
                    <el-button link type="primary">补传内容</el-button>
                  </el-upload>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="机构编码" min-width="140" align="center">
            <template #default="{ row }">
              <span class="mono">{{ fmtText(row.institution_code) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="institution_display_name" label="机构" min-width="160" align="center" />
          <el-table-column label="报告状态" min-width="120" align="center" :show-overflow-tooltip="false">
            <template #default="{ row }">
              <StatusTag :map="BATCH_DOC" :code="row.document.status" effect="plain" />
            </template>
          </el-table-column>
          <el-table-column label="数据行数" min-width="110" align="center">
            <template #default="{ row }">{{ row.document.row_count ?? '—' }}</template>
          </el-table-column>
          <el-table-column label="文件" min-width="100" align="center">
            <template #default="{ row }">{{ row.files.length }}</template>
          </el-table-column>
        </AppTable>

        <div v-if="!readOnly && detail.batch.state !== 'REJECTED'" class="upload-bar">
          <div class="toolbar toolbar-compact">
            <el-select v-model="upload.institutionCode" placeholder="选机构" class="wxb-field-md" filterable>
              <el-option v-for="i in institutions" :key="i.code" :label="`${i.display_name}（${i.code}）`" :value="i.code" />
            </el-select>
            <el-upload
              :auto-upload="false"
              :show-file-list="false"
              accept=".xls,.xlsx"
              :on-change="({ raw }) => (upload.file = raw)"
            >
              <el-button icon="FolderOpened">选择文件</el-button>
            </el-upload>
            <span v-if="upload.file" class="selected-file mono">{{ upload.file.name }}</span>
            <el-button type="primary" :loading="uploading" :disabled="!upload.institutionCode || !upload.file" @click="submitUpload">
              上传
            </el-button>
          </div>
        </div>

        <h4 class="section-title">手机落盘</h4>
        <AppTable :data="detail.device_files" empty-text="还没有手机核对过这批文件">
          <el-table-column prop="device_name" label="设备" min-width="130" align="center" />
          <el-table-column label="文件" min-width="200" align="center">
            <template #default="{ row }">
              <span class="mono">{{ fmtText(row.publish_name) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="落盘状态" min-width="140" align="center" :show-overflow-tooltip="false">
            <template #default="{ row }">
              <StatusTag :map="DEVICE_FILE" :code="row.state" effect="plain" />
            </template>
          </el-table-column>
          <el-table-column label="核对" min-width="180" align="center">
            <template #default="{ row }">
              <span class="mono">{{ row.attempts }} 次 · {{ row.last_checked_at || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="说明" min-width="150" align="center">
            <template #default="{ row }">
              <span :class="{ muted: !row.detail }">{{ fmtText(row.detail) }}</span>
            </template>
          </el-table-column>
          <el-table-column v-if="!readOnly" label="操作" min-width="120" align="center" fixed="right" :show-overflow-tooltip="false">
            <template #default="{ row }">
              <el-button v-if="row.state !== 'PENDING'" link type="primary" @click="retry(row)">重试推送</el-button>
              <span v-else class="muted">—</span>
            </template>
          </el-table-column>
        </AppTable>

        <h4 class="section-title">这批展开的活动</h4>
        <AppTable :data="detail.campaigns" empty-text="封存后会按“启用即发送”自动展开，这里还没有活动">
          <el-table-column label="活动" min-width="100" align="center">
            <template #default="{ row }">
              <el-link type="primary" @click="$router.push(`/campaigns/${row.id}`)">#{{ row.id }}</el-link>
            </template>
          </el-table-column>
          <el-table-column prop="account_id" label="账号 ID" min-width="110" align="center" />
          <el-table-column label="状态" min-width="130" align="center" :show-overflow-tooltip="false">
            <template #default="{ row }">
              <StatusTag :map="CAMPAIGN" :code="row.state" dot />
            </template>
          </el-table-column>
          <el-table-column label="群访问 / 发送对" min-width="150" align="center">
            <template #default="{ row }">{{ row.total_visits }} / {{ row.total_pairs }}</template>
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
        </AppTable>
      </template>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { listBatches, getBatch, createBatch, importManifest, uploadBatchFile, uploadRegisteredFile, sealBatch, scheduleBatch, unscheduleBatch, retryDeviceFile } from '@/api/batch'
import { listPacingProfiles } from '@/api/pacing'
import { allInstitutions } from '@/api/institution'
import { BATCH, BATCH_DOC, CAMPAIGN, DEVICE_FILE, REPORT_FILE } from '@/constants/labels'
import { fmtBytes, fmtText, fmtTime, shortSha } from '@/utils/format'
import { pollCommand } from '@/utils/command'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const readOnly = computed(() => useUserStore().isReadOnly)
const loading = ref(false)
const saving = ref(false)
const uploading = ref(false)
const rows = ref([])
const pacingProfiles = ref([])
const institutions = ref([])
const query = reactive({ state: '' })
const create = reactive({ visible: false })
const createFormRef = ref()
const createForm = reactive({ external_batch_id: '', business_date: '', pacing_profile_code: 'human_standard', remark: '' })
const createRules = {
  external_batch_id: [
    { required: true, message: '请输入批次号', trigger: 'blur' },
    { pattern: /^[^/\\:*?"<>|\s]+$/, message: '批次号不能包含 / \\ : * ? " < > | 和空白', trigger: 'blur' }
  ],
  business_date: [{ required: true, message: '请选择业务日期', trigger: 'change' }]
}
const manifest = reactive({ visible: false, text: '' })
const schedule = reactive({ visible: false, row: null, startAt: '' })
const detail = reactive({ visible: false, batch: null, documents: [], campaigns: [], device_files: [] })
const upload = reactive({ institutionCode: '', file: null })

async function load() {
  loading.value = true
  try {
    rows.value = await listBatches({ state: query.state || undefined })
  } finally {
    loading.value = false
  }
}

function openCreate() {
  Object.assign(createForm, { external_batch_id: '', business_date: new Date().toISOString().slice(0, 10), pacing_profile_code: 'human_standard', remark: '' })
  create.visible = true
}

async function submitCreate() {
  await createFormRef.value.validate()
  saving.value = true
  try {
    const id = await createBatch(createForm)
    create.visible = false
    ElMessage.success('批次已建好，接下来给各机构上传文件')
    await load()
    await showDetail(id)
  } finally {
    saving.value = false
  }
}

function openManifest() {
  manifest.text = ''
  manifest.visible = true
}

async function submitManifest() {
  saving.value = true
  try {
    const id = await importManifest(manifest.text)
    manifest.visible = false
    ElMessage.success('manifest 已登记，缺的文件内容可以在详情里补传')
    await load()
    await showDetail(id)
  } finally {
    saving.value = false
  }
}

function openDetail(row) {
  showDetail(row.id)
}

async function showDetail(id) {
  detail.visible = true
  const data = await getBatch(id)
  Object.assign(detail, data)
}

/** 封存要求登记的文件都已校验通过；封存后立刻按启用关系展开活动，所以让运营确认一下 */
async function seal(row) {
  const when = row.scheduled_at ? `，到 ${row.scheduled_at} 手机就绪才自动开始发` : '马上会按所有启用的群 × 机构展开发送任务'
  await ElMessageBox.confirm(`封存「${row.external_batch_id}」后${when}，确定封存？`, '封存确认', { type: 'warning' })
  await sealBatch(row.id)
  ElMessage.success('已封存，活动正在展开')
  await load()
  if (detail.visible && detail.batch && detail.batch.id === row.id) await showDetail(row.id)
}

function openSchedule(row) {
  Object.assign(schedule, { visible: true, row, startAt: row.scheduled_at || '' })
}

async function submitSchedule() {
  if (!schedule.startAt) {
    ElMessage.warning('请选一个开始时间')
    return
  }
  saving.value = true
  try {
    await scheduleBatch(schedule.row.id, schedule.startAt)
    ElMessage.success('已设置定时')
    schedule.visible = false
    await load()
  } finally {
    saving.value = false
  }
}

async function unschedule() {
  await unscheduleBatch(schedule.row.id)
  ElMessage.success('已取消定时')
  schedule.visible = false
  await load()
}

async function submitUpload() {
  uploading.value = true
  try {
    await uploadBatchFile(detail.batch.id, upload.institutionCode, upload.file)
    ElMessage.success('文件已校验通过')
    Object.assign(upload, { institutionCode: '', file: null })
    await showDetail(detail.batch.id)
    await load()
  } finally {
    uploading.value = false
  }
}

async function uploadRegistered(file, raw) {
  await uploadRegisteredFile(file.id, raw)
  ElMessage.success(`${file.publish_name} 已校验通过`)
  await showDetail(detail.batch.id)
  await load()
}

/** 重试推送是让手机那边的代理重新推一遍文件，命令是异步的，这里拿着命令 id 轮询到出结果 */
async function retry(row) {
  const command = await retryDeviceFile(row.id)
  const latest = await pollCommand(command.id, { maxAttempts: 30, intervalMs: 2000 })
  if (latest?.state === 'DONE') {
    ElMessage.success('手机上的文件已重新推送并核对通过')
  } else if (latest?.state === 'FAILED') {
    ElMessage.error(`推送失败：${latest.result?.message || latest.result?.code || '设备代理返回失败'}`)
  }
  await showDetail(detail.batch.id)
}

onMounted(async () => {
  await load()
  pacingProfiles.value = await listPacingProfiles()
  institutions.value = await allInstitutions()
})
</script>

<style scoped>
.drawer-summary {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 12px 14px;
  margin-bottom: 16px;
  border-radius: var(--wxb-radius-sm);
  background: var(--wxb-primary-softer);
  border: 1px solid var(--wxb-primary-border);
}

.summary-chip {
  font-size: var(--wxb-font-xs);
  color: #244782;
}

.expansion {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.file-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: var(--wxb-radius-sm);
  background: #ffffff;
  border: 1px solid var(--wxb-border-light);
}

.file-name {
  flex: 1;
  min-width: 180px;
  word-break: break-all;
}

.file-meta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.upload-bar {
  padding: 14px 16px;
  margin-bottom: 18px;
  border-radius: var(--wxb-radius-sm);
  background: var(--wxb-bg-subtle);
  border: 1px solid var(--wxb-border-light);
}

.selected-file {
  padding: 4px 10px;
  border-radius: 6px;
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 22px 0 10px;
  font-size: var(--wxb-font-md);
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.section-title::before {
  content: '';
  width: 4px;
  height: 15px;
  border-radius: 999px;
  background: var(--wxb-primary);
}
</style>
