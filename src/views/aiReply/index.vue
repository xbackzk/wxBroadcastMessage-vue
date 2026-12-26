<template>
  <div class="page ai-reply-page">
    <AppPageCard>
      <template #toolbar>
        <div class="ai-header-bar">
          <div class="ai-header-spacer" aria-hidden="true" />
          <div class="segmented-tabs" role="tablist" aria-label="AI 回复视图切换">
            <span class="segmented-slider" :class="{ 'is-second': tab === 'rule' }" aria-hidden="true" />
            <button
              type="button"
              role="tab"
              class="segmented-tab"
              :class="{ 'is-active': tab === 'jobs' }"
              :aria-selected="tab === 'jobs'"
              @click="switchTab('jobs')"
            >
              <el-icon class="tab-icon"><ChatLineRound /></el-icon>
              <span>回复任务</span>
              <span v-if="total > 0" class="tab-count">{{ total }}</span>
            </button>
            <button
              type="button"
              role="tab"
              class="segmented-tab"
              :class="{ 'is-active': tab === 'rule' }"
              :aria-selected="tab === 'rule'"
              @click="switchTab('rule')"
            >
              <el-icon class="tab-icon"><Setting /></el-icon>
              <span>群规则</span>
            </button>
          </div>
          <div class="ai-header-actions">
            <el-button icon="Refresh" :loading="refreshLoading" @click="refresh">刷新</el-button>
          </div>
        </div>
      </template>

      <template v-if="tab === 'jobs'">
        <div class="jobs-filter-bar">
          <el-select v-model="query.group_id" clearable filterable placeholder="全部群" class="wxb-field-md" @change="searchJobs">
            <el-option v-for="group in groups" :key="group.id" :label="group.display_name" :value="group.id" />
          </el-select>
          <el-select v-model="query.state" clearable placeholder="全部状态" class="wxb-field-sm" @change="searchJobs">
            <el-option v-for="(item, code) in AI_REPLY_JOB_STATE" :key="code" :label="item.text" :value="code" />
          </el-select>
          <el-select v-model="query.trigger_type" clearable placeholder="全部触发" class="wxb-field-sm" @change="searchJobs">
            <el-option label="关键词" value="KEYWORD" />
            <el-option label="真实 @" value="MENTION" />
          </el-select>
          <el-button type="primary" icon="Search" @click="searchJobs">查询</el-button>
          <el-button v-if="hasJobFilter" link type="primary" @click="resetJobFilters">重置筛选</el-button>
        </div>

        <AppTable
          v-model:page="query.page"
          v-model:page-size="query.size"
          :data="jobs"
          :loading="loading"
          :total="total"
          @page-change="loadJobs"
        >
          <el-table-column prop="id" label="ID" width="72" align="center" />
          <el-table-column label="目标" width="112" align="center">
            <template #default="{ row }">
              {{ row.target_type === 'PRIVATE' ? `个人 #${row.private_target_id}` : `群 #${row.group_id}` }}
            </template>
          </el-table-column>
          <el-table-column label="触发" width="96" align="center" :show-overflow-tooltip="false">
            <template #default="{ row }">
              <StatusTag
                :text="row.trigger_type === 'MENTION' ? '真实 @' : '关键词'"
                :type="row.trigger_type === 'MENTION' ? 'primary' : 'info'"
                effect="plain"
              />
            </template>
          </el-table-column>
          <el-table-column label="问题" min-width="200" align="center">
            <template #default="{ row }">{{ fmtText(row.question_text) }}</template>
          </el-table-column>
          <el-table-column label="状态" width="125" align="center" :show-overflow-tooltip="false">
            <template #default="{ row }">
              <StatusTag :map="AI_REPLY_JOB_STATE" :code="row.state" dot />
            </template>
          </el-table-column>
          <el-table-column label="答案" min-width="220" align="center">
            <template #default="{ row }">
              <span :class="{ muted: !row.answer_text }">{{ fmtText(row.answer_text) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="send_attempt" label="发送次数" width="92" align="center" />
          <el-table-column label="创建时间" width="176" align="center">
            <template #default="{ row }">
              <span class="mono">{{ fmtTime(row.created_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="240" align="center" fixed="right" :show-overflow-tooltip="false">
            <template #default="{ row }">
              <div class="table-actions">
                <el-button link type="primary" @click="openDetail(row)">详情</el-button>
                <el-button v-if="!readOnly && row.state === 'WAITING_REVIEW'" link type="success" @click="openReview(row)">审核</el-button>
                <el-button v-if="!readOnly && row.state === 'UNCERTAIN'" link type="warning" @click="openResolve(row)">人工裁决</el-button>
                <el-button v-if="!readOnly && row.state === 'FAILED' && !row.send_attempt" link type="primary" @click="retryJob(row)">重试</el-button>
                <el-button v-if="!readOnly && ['WAITING_REVIEW', 'READY'].includes(row.state)" link type="danger" @click="cancelJob(row)">取消</el-button>
              </div>
            </template>
          </el-table-column>
        </AppTable>
      </template>

      <template v-else>
        <div class="rule-workspace">
          <div class="rule-selector-bar">
            <div class="rule-selector-left">
              <el-radio-group v-model="ruleType" @change="onRuleTypeChange">
                <el-radio-button value="GROUP">群聊</el-radio-button>
                <el-radio-button value="PRIVATE">个人会话</el-radio-button>
              </el-radio-group>
              <span class="selector-label">{{ ruleType === 'GROUP' ? '目标群' : '个人会话' }}</span>
              <el-select v-if="ruleType === 'GROUP'" v-model="ruleGroupId" filterable placeholder="选择要配置的群" class="wxb-field-lg" @change="loadRule">
                <el-option v-for="group in groups" :key="group.id" :label="`${group.display_name}（#${group.id}）`" :value="group.id" />
              </el-select>
              <el-select v-else v-model="privateTargetId" filterable placeholder="选择个人会话白名单" class="wxb-field-lg" @change="loadRule">
                <el-option v-for="item in privateTargets" :key="item.id"
                           :label="`${item.display_name}（${item.console_username || '未绑定平台用户'}，#${item.id}）`" :value="item.id" />
              </el-select>
              <el-button v-if="ruleType === 'PRIVATE'" plain :disabled="readOnly" @click="openPrivateForm">新增 / 启停</el-button>
              <StatusTag
                v-if="currentRuleTargetId && rule.configured === false"
                text="未配置 · 默认值"
                type="info"
                effect="plain"
              />
              <StatusTag
                v-else-if="currentRuleTargetId"
                :text="form.enabled ? '已启用' : '已停用'"
                :type="form.enabled ? 'success' : 'warning'"
                dot
              />
            </div>
            <div class="rule-selector-actions">
              <el-button icon="Search" :disabled="!currentRuleTargetId" :loading="ruleLoading" @click="loadRule">加载规则</el-button>
              <el-button icon="CircleCheck" :disabled="!currentRuleTargetId" :loading="verifying" @click="verifyRule">校验配置</el-button>
              <el-button type="primary" :loading="saving" :disabled="!ruleReady || readOnly || saving" @click="saveRule">保存规则</el-button>
            </div>
          </div>

          <div v-if="!currentRuleTargetId" class="rule-empty-card">
            <el-empty :description="ruleType === 'GROUP' ? '请先在上方选择已登记的群' : '请先新增并选择个人会话白名单；个人会话与群聊共用可回复文档范围'" :image-size="72" />
          </div>

          <template v-else>
            <el-alert
              v-if="rule.configured === false"
              :title="`${ruleType === 'GROUP' ? '该群' : '该个人会话'}尚未配置 AI 回复规则，以下为默认值，保存后生效。`"
              type="info"
              :closable="false"
              show-icon
              class="rule-hint"
            />

            <el-form v-loading="ruleLoading" label-position="top" class="rule-form" :disabled="readOnly || !ruleReady || saving">
              <div class="rule-top-grid">
                <section class="rule-card">
                  <div class="rule-card-head">
                    <span class="rule-card-accent" />
                    <span class="rule-card-title">基础与回复策略</span>
                  </div>

                  <div class="switch-group">
                    <div class="switch-row">
                      <div class="switch-meta">
                        <span class="switch-name">启用 AI 回复</span>
                        <span class="switch-desc">开启后监听该会话消息并生成回复任务</span>
                      </div>
                      <el-switch v-model="form.enabled" />
                    </div>
                    <div class="switch-row">
                      <div class="switch-meta">
                        <span class="switch-name">关键词触发</span>
                        <span class="switch-desc">开启时仅精确关键词可开启新会话；关闭后任意文本可触发，但受冷却和小时限量</span>
                      </div>
                      <el-switch v-model="form.keyword_enabled" />
                    </div>
                    <div class="switch-row is-disabled">
                      <div class="switch-meta">
                        <span class="switch-name">真实 @ 触发</span>
                        <span class="switch-desc">接收端探针通过前保持关闭</span>
                      </div>
                      <el-switch v-model="form.mention_enabled" disabled />
                    </div>
                  </div>

                  <el-form-item label="知识范围" class="rule-field">
                    <el-input v-model="form.knowledge_profile_code" placeholder="如 WECHAT_DEFAULT" />
                    <div class="field-help">需在 AiChat 中配置可读身份和可回复文档范围；群聊与个人会话共用这一范围</div>
                  </el-form-item>

                  <el-form-item label="回复模式" class="rule-field rule-field-last">
                    <el-radio-group v-model="form.reply_mode" class="mode-options">
                      <el-radio value="REVIEW" border>
                        <div class="mode-option-body">
                          <span class="mode-option-title">人工审核</span>
                          <span class="mode-option-desc">生成后需人工确认再发送</span>
                        </div>
                      </el-radio>
                      <el-radio value="AUTO" :disabled="!isAdmin" border>
                        <div class="mode-option-body">
                          <span class="mode-option-title">自动发送</span>
                          <span class="mode-option-desc">{{ isAdmin ? '生成后自动进入发送队列' : '仅管理员可启用自动模式' }}</span>
                        </div>
                      </el-radio>
                    </el-radio-group>
                    <div class="field-help">默认人工审核；自动模式仍需完成真机与质量验收后再开启。</div>
                  </el-form-item>
                </section>

                <section class="rule-card rule-card-stretch">
                  <div class="rule-card-head">
                    <span class="rule-card-accent" />
                    <span class="rule-card-title">触发与关键词</span>
                    <span class="rule-card-badge">{{ form.keyword_enabled ? `${keywordCount} 条关键词` : '任意消息模式' }}</span>
                  </div>

                  <el-form-item label="匹配方式" class="rule-field">
                    <el-select v-model="form.keyword_match_type" disabled style="width: 100%">
                      <el-option label="EXACT（精确文本）" value="EXACT" />
                    </el-select>
                  </el-form-item>

                  <el-form-item label="精确关键词" class="rule-field rule-field-grow rule-field-last">
                    <el-input
                      v-model="form.keywordsText"
                      type="textarea"
                      :rows="6"
                      resize="vertical"
                      class="keywords-textarea"
                      placeholder="每行一个，只有整条消息归一空白后完全相等才触发"
                    />
                    <div class="field-help">每行填写一个完整关键词；关闭关键词后（且 @ 关闭）任意文本可开启一次回复，受频控；会话开启后的追问不需要关键词</div>
                  </el-form-item>
                </section>
              </div>

              <section class="rule-card">
                <div class="rule-card-head">
                  <span class="rule-card-accent" />
                  <span class="rule-card-title">频控与超时参数</span>
                  <span class="rule-card-sub">控制触发频次、生成时效与单条答案长度</span>
                </div>

                <div class="param-grid param-grid-3">
                  <el-form-item label="目标冷却（秒）" class="param-item">
                    <el-input-number v-model="form.group_cooldown_seconds" :min="0" :max="3600" controls-position="right" class="full-number" />
                  </el-form-item>
                  <el-form-item label="发送人冷却（秒）" class="param-item">
                    <el-input-number v-model="form.sender_cooldown_seconds" :min="0" :max="7200" controls-position="right" class="full-number" />
                  </el-form-item>
                  <el-form-item label="每小时上限" class="param-item">
                    <el-input-number v-model="form.hourly_reply_limit" :min="1" :max="1000" controls-position="right" class="full-number" />
                  </el-form-item>
                </div>

                <div class="param-divider" />

                <div class="param-grid param-grid-4">
                  <el-form-item label="生成截止（秒）" class="param-item">
                    <el-input-number v-model="form.generation_deadline_seconds" :min="5" :max="600" controls-position="right" class="full-number" />
                  </el-form-item>
                  <el-form-item label="发送有效（秒）" class="param-item">
                    <el-input-number v-model="form.answer_ttl_seconds" :min="10" :max="3600" controls-position="right" class="full-number" />
                  </el-form-item>
                  <el-form-item label="审核有效（秒）" class="param-item">
                    <el-input-number v-model="form.review_ttl_seconds" :min="60" :max="259200" controls-position="right" class="full-number" />
                  </el-form-item>
                  <el-form-item label="答案字符上限" class="param-item">
                    <el-input-number v-model="form.max_answer_chars" :min="50" :max="2000" controls-position="right" class="full-number" />
                  </el-form-item>
                </div>

              </section>
            </el-form>

            <div v-if="verifyResult" class="verify-panel">
              <div class="verify-title">
                <span>配置校验结果</span>
                <StatusTag :text="verifyResult.ok ? '通过' : '未通过'" :type="verifyResult.ok ? 'success' : 'warning'" dot />
              </div>
              <div class="verify-list">
                <div v-for="check in verifyResult.checks" :key="check.code" class="verify-row">
                  <StatusTag :text="check.ok ? '通过' : '待处理'" :type="check.ok ? 'success' : 'warning'" effect="plain" />
                  <span class="verify-code">{{ check.code }}</span>
                  <span class="muted">{{ check.message }}</span>
                </div>
              </div>
            </div>
          </template>
        </div>
      </template>
    </AppPageCard>

    <AppDialog v-model="detail.visible" title="回复任务详情" size="xl" :show-footer="false">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="任务 ID">{{ detail.job.id }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <StatusTag :map="AI_REPLY_JOB_STATE" :code="detail.job.state" dot />
        </el-descriptions-item>
        <el-descriptions-item label="目标">
          {{ detail.job.target_type === 'PRIVATE' ? `个人 #${detail.job.private_target_id}` : `群 #${detail.job.group_id}` }}
        </el-descriptions-item>
        <el-descriptions-item label="设备 ID">{{ detail.job.device_id }}</el-descriptions-item>
        <el-descriptions-item label="触发方式">{{ detail.job.trigger_type }}</el-descriptions-item>
        <el-descriptions-item label="知识范围">{{ detail.job.knowledge_profile_code }}</el-descriptions-item>
        <el-descriptions-item label="问题" :span="2">{{ detail.job.question_text }}</el-descriptions-item>
        <el-descriptions-item label="生成的答案" :span="2">{{ fmtText(detail.job.answer_text) }}</el-descriptions-item>
        <el-descriptions-item label="引用" :span="2">{{ fmtReferences(detail.job.references_json) }}</el-descriptions-item>
        <el-descriptions-item label="错误码">{{ fmtText(detail.job.last_error_code) }}</el-descriptions-item>
        <el-descriptions-item label="错误信息">{{ fmtText(detail.job.last_error_message) }}</el-descriptions-item>
        <el-descriptions-item label="模型 / 耗时">{{ fmtText(detail.job.model_name) }} / {{ fmtText(detail.job.ai_elapsed_ms) }} ms</el-descriptions-item>
        <el-descriptions-item label="发送次数">{{ fmtText(detail.job.send_attempt) }}</el-descriptions-item>
      </el-descriptions>
      <div class="timeline-title">任务时间线</div>
      <el-timeline>
        <el-timeline-item v-for="event in detail.events" :key="event.id" :timestamp="fmtTime(event.created_at)" placement="top">
          <strong>{{ event.event_type }}</strong>
          <span class="muted"> · {{ event.actor }} · {{ fmtText(event.state) }}</span>
          <div v-if="event.detail_json" class="event-detail">{{ event.detail_json }}</div>
        </el-timeline-item>
      </el-timeline>
    </AppDialog>

    <AppDialog
      v-model="review.visible"
      title="审核 AI 回复"
      size="lg"
      confirm-text="通过并发送"
      :confirm-loading="saving"
      @confirm="approveReview"
    >
      <el-alert title="发送前会重新校验长度、引用和纯文本格式；通过后答案仅在设定有效期内有效。" type="info" :closable="false" show-icon />
      <el-form label-width="80px" class="review-form">
        <el-form-item label="回复内容">
          <el-input v-model="review.answer" type="textarea" :rows="8" />
        </el-form-item>
        <el-form-item label="审核备注">
          <el-input v-model="review.note" type="textarea" :rows="2" placeholder="可选" />
        </el-form-item>
      </el-form>
      <el-button type="danger" plain :disabled="saving" @click="rejectReview">拒绝该任务</el-button>
    </AppDialog>

    <AppDialog
      v-model="resolve.visible"
      title="人工裁决不确定任务"
      size="md"
      confirm-text="提交裁决"
      :confirm-loading="saving"
      @confirm="submitResolve"
    >
      <el-alert title="请先在对应聊天会话内核对实际气泡，再选择裁决结果。" type="warning" :closable="false" show-icon />
      <el-form label-width="90px" class="review-form">
        <el-form-item label="裁决方式">
          <el-radio-group v-model="resolve.resolution">
            <el-radio value="MARK_SENT">会话内已确认发出</el-radio>
            <el-radio value="CONFIRM_NOT_SENT_AND_RETRY">确认未发，重新排队</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="裁决说明">
          <el-input v-model="resolve.note" type="textarea" :rows="3" placeholder="请填写核对依据" />
        </el-form-item>
      </el-form>
    </AppDialog>

    <AppDialog
      v-model="privateForm.visible"
      title="个人会话白名单"
      size="md"
      confirm-text="保存个人会话"
      :confirm-loading="saving"
      @confirm="savePrivateTarget"
    >
      <el-alert title="会话显示名必须与聊天页标题完全一致；同一账号和显示名再次保存可启停或更新备注。" type="info" :closable="false" show-icon />
      <el-form label-width="100px" class="review-form">
        <el-form-item label="所属账号">
          <el-select v-model="privateForm.accountId" filterable placeholder="选择微信账号" style="width: 100%">
            <el-option v-for="item in accounts" :key="item.id" :label="item.label" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="会话显示名">
          <el-input v-model="privateForm.displayName" placeholder="联系人昵称或备注名" />
        </el-form-item>
        <el-form-item label="平台用户">
          <el-select v-model="privateForm.consoleUserId" clearable filterable placeholder="销售单查询时使用的平台身份" style="width: 100%">
            <el-option v-for="item in platformUsers" :key="item.id" :disabled="!item.enabled"
                       :label="`${item.display_name || item.username}（${item.username}）${item.kb_user_id ? '' : ' · 未绑定 AiChat'}`"
                       :value="item.id" />
          </el-select>
          <div class="field-help">销售单按“微信会话 → 平台用户 → AiChat 用户及部门”校验权限；平台用户需先在用户管理中绑定 AiChat 身份</div>
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="privateForm.enabled" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="privateForm.remark" type="textarea" :rows="2" placeholder="可选" />
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { allAccounts } from '@/api/account'
import { listGroups } from '@/api/group'
import {
  approveAiReplyJob,
  cancelAiReplyJob,
  getAiReplyJob,
  getAiReplyPrivateRule,
  getAiReplyRule,
  listAiReplyBindingUsers,
  listAiReplyPrivateTargets,
  listAiReplyJobs,
  rejectAiReplyJob,
  resolveAiReplyJob,
  retryAiReplyJob,
  saveAiReplyPrivateRule,
  saveAiReplyPrivateTarget,
  saveAiReplyRule,
  verifyAiReplyPrivateRule,
  verifyAiReplyRule
} from '@/api/aiReply'
import { AI_REPLY_JOB_STATE } from '@/constants/labels'
import { fmtText, fmtTime } from '@/utils/format'
import AppPageCard from '@/components/common/AppPageCard.vue'
import AppTable from '@/components/common/AppTable.vue'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'

const store = useUserStore()
const readOnly = computed(() => store.isReadOnly)
const isAdmin = computed(() => store.isAdmin)
const tab = ref('jobs')
const loading = ref(false)
const ruleLoading = ref(false)
const saving = ref(false)
const verifying = ref(false)
const groups = ref([])
const jobs = ref([])
const total = ref(0)
const query = reactive({ page: 1, size: 20, group_id: null, state: '', trigger_type: '' })
const ruleGroupId = ref(null)
const ruleType = ref('GROUP')
const privateTargets = ref([])
const privateTargetId = ref(null)
const accounts = ref([])
const platformUsers = ref([])
const rule = reactive({ configured: false })
const form = reactive(defaultRule())
const verifyResult = ref(null)
const detail = reactive({ visible: false, job: {}, events: [] })
const review = reactive({ visible: false, id: null, answer: '', note: '' })
const resolve = reactive({ visible: false, id: null, resolution: 'MARK_SENT', note: '' })
const privateForm = reactive({ visible: false, accountId: null, displayName: '', consoleUserId: null, enabled: true, remark: '' })
const loadedRuleTarget = ref('')
let ruleRequestVersion = 0
let verifyRequestVersion = 0

const refreshLoading = computed(() => tab.value === 'rule' ? ruleLoading.value : loading.value)
const hasJobFilter = computed(() => Boolean(query.group_id || query.state || query.trigger_type))
const currentRuleTargetId = computed(() => ruleType.value === 'GROUP' ? ruleGroupId.value : privateTargetId.value)
const currentRuleTargetKey = computed(() => ruleTargetKey(ruleType.value, currentRuleTargetId.value))
const ruleReady = computed(() => Boolean(currentRuleTargetId.value)
  && loadedRuleTarget.value === currentRuleTargetKey.value && !ruleLoading.value)
const keywordCount = computed(() =>
  form.keywordsText
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean).length
)

function ruleTargetKey(type, id) {
  return id ? `${type}:${id}` : ''
}

function fmtReferences(value) {
  if (!value || typeof value !== 'string') return fmtText(value)
  try {
    const metadata = JSON.parse(value)
    const references = Array.isArray(metadata) ? metadata : metadata.references
    return references?.length ? JSON.stringify(references) : '-'
  } catch {
    return fmtText(value)
  }
}

function defaultRule() {
  return {
    enabled: false, keyword_enabled: true, mention_enabled: false, keyword_match_type: 'EXACT',
    keywordsText: '', bot_aliases: [], knowledge_profile_code: 'WECHAT_DEFAULT', reply_mode: 'REVIEW',
    group_cooldown_seconds: 15, sender_cooldown_seconds: 30, hourly_reply_limit: 20,
    generation_deadline_seconds: 90, answer_ttl_seconds: 120, review_ttl_seconds: 1800, max_answer_chars: 500
  }
}

async function loadGroups() {
  const page = await listGroups({ page: 1, size: 100 })
  groups.value = page.records || []
  if (!ruleGroupId.value && groups.value.length) ruleGroupId.value = groups.value[0].id
}

async function loadPrivateTargets() {
  privateTargets.value = await listAiReplyPrivateTargets()
  if (!privateTargetId.value && privateTargets.value.length) privateTargetId.value = privateTargets.value[0].id
}

async function loadAccounts() {
  try {
    accounts.value = await allAccounts()
  } catch {
    accounts.value = []
  }
}

async function loadPlatformUsers() {
  try {
    platformUsers.value = await listAiReplyBindingUsers()
  } catch {
    platformUsers.value = []
  }
}

async function loadJobs() {
  loading.value = true
  try {
    const page = await listAiReplyJobs({
      page: query.page, size: query.size, groupId: query.group_id || undefined,
      state: query.state || undefined, triggerType: query.trigger_type || undefined
    })
    jobs.value = page.records || []
    total.value = page.total || 0
  } finally {
    loading.value = false
  }
}

function searchJobs() {
  query.page = 1
  loadJobs()
}

function resetJobFilters() {
  Object.assign(query, { group_id: null, state: '', trigger_type: '', page: 1 })
  loadJobs()
}

async function loadRule() {
  const requestVersion = ++ruleRequestVersion
  verifyRequestVersion += 1
  verifyResult.value = null
  verifying.value = false
  const type = ruleType.value
  const id = currentRuleTargetId.value
  const target = ruleTargetKey(type, id)
  loadedRuleTarget.value = ''
  if (!id) {
    ruleLoading.value = false
    return
  }
  ruleLoading.value = true
  try {
    const data = type === 'GROUP' ? await getAiReplyRule(id) : await getAiReplyPrivateRule(id)
    if (requestVersion !== ruleRequestVersion || target !== currentRuleTargetKey.value) return
    Object.assign(rule, data || {})
    Object.assign(form, defaultRule(), {
      enabled: !!data?.enabled, keyword_enabled: !!data?.keyword_enabled, mention_enabled: false,
      keyword_match_type: data?.keyword_match_type || 'EXACT',
      keywordsText: (data?.keywords || []).join('\n'), bot_aliases: data?.bot_aliases || [],
      knowledge_profile_code: data?.knowledge_profile_code || '', reply_mode: data?.reply_mode || 'REVIEW',
      group_cooldown_seconds: data?.group_cooldown_seconds ?? 15,
      sender_cooldown_seconds: data?.sender_cooldown_seconds ?? 30,
      hourly_reply_limit: data?.hourly_reply_limit ?? 20,
      generation_deadline_seconds: data?.generation_deadline_seconds ?? 90,
      answer_ttl_seconds: data?.answer_ttl_seconds ?? 120,
      review_ttl_seconds: data?.review_ttl_seconds ?? 1800,
      max_answer_chars: data?.max_answer_chars ?? 500
    })
    loadedRuleTarget.value = target
    verifyResult.value = null
  } finally {
    if (requestVersion === ruleRequestVersion) ruleLoading.value = false
  }
}

async function saveRule() {
  const type = ruleType.value
  const id = currentRuleTargetId.value
  const target = ruleTargetKey(type, id)
  if (!id || ruleLoading.value || loadedRuleTarget.value !== target) {
    ElMessage.warning('请等待当前目标的规则加载完成')
    return
  }
  verifyRequestVersion += 1
  verifyResult.value = null
  verifying.value = false
  saving.value = true
  try {
    const payload = {
      enabled: form.enabled, keyword_enabled: form.keyword_enabled, mention_enabled: false,
      keyword_match_type: 'EXACT',
      keywords: form.keywordsText.split('\n').map((item) => item.trim()).filter(Boolean),
      bot_aliases: form.bot_aliases || [], knowledge_profile_code: form.knowledge_profile_code,
      reply_mode: form.reply_mode, group_cooldown_seconds: form.group_cooldown_seconds,
      sender_cooldown_seconds: form.sender_cooldown_seconds, hourly_reply_limit: form.hourly_reply_limit,
      generation_deadline_seconds: form.generation_deadline_seconds, answer_ttl_seconds: form.answer_ttl_seconds,
      review_ttl_seconds: form.review_ttl_seconds, max_answer_chars: form.max_answer_chars
    }
    const saved = type === 'GROUP'
      ? await saveAiReplyRule(id, payload)
      : await saveAiReplyPrivateRule(id, payload)
    if (target === currentRuleTargetKey.value) {
      Object.assign(rule, saved || {})
      ElMessage.success('规则已保存')
      await loadRule()
    } else {
      ElMessage.success('原目标规则已保存')
    }
  } finally {
    saving.value = false
  }
}

async function verifyRule() {
  const type = ruleType.value
  const id = currentRuleTargetId.value
  if (!id) return
  const target = ruleTargetKey(type, id)
  const requestVersion = ++verifyRequestVersion
  verifying.value = true
  try {
    const result = type === 'GROUP' ? await verifyAiReplyRule(id) : await verifyAiReplyPrivateRule(id)
    if (requestVersion === verifyRequestVersion && target === currentRuleTargetKey.value) {
      verifyResult.value = result
    }
  } finally {
    if (requestVersion === verifyRequestVersion) verifying.value = false
  }
}

async function onRuleTypeChange() {
  verifyResult.value = null
  if (ruleType.value === 'PRIVATE' && !privateTargetId.value && privateTargets.value.length) {
    privateTargetId.value = privateTargets.value[0].id
  }
  await loadRule()
}

function openPrivateForm() {
  const target = privateTargets.value.find((item) => item.id === privateTargetId.value)
  Object.assign(privateForm, {
    visible: true, accountId: target?.account_id || accounts.value[0]?.id || null,
    displayName: target?.display_name || '', consoleUserId: target?.console_user_id || null,
    enabled: target?.enabled ?? true, remark: target?.remark || ''
  })
}

async function savePrivateTarget() {
  if (!privateForm.accountId || !privateForm.displayName.trim()) {
    ElMessage.warning('请选择账号并填写会话显示名')
    return
  }
  saving.value = true
  try {
    const saved = await saveAiReplyPrivateTarget({
      account_id: privateForm.accountId, display_name: privateForm.displayName.trim(),
      console_user_id: privateForm.consoleUserId, enabled: privateForm.enabled, remark: privateForm.remark
    })
    privateForm.visible = false
    await loadPrivateTargets()
    privateTargetId.value = saved.id
    ruleType.value = 'PRIVATE'
    ElMessage.success('个人会话白名单已保存')
    await loadRule()
  } finally {
    saving.value = false
  }
}

async function openDetail(row) {
  const data = await getAiReplyJob(row.id)
  detail.job = data.job || {}
  detail.events = data.events || []
  detail.visible = true
}

function openReview(row) {
  Object.assign(review, { visible: true, id: row.id, answer: row.answer_text || '', note: '' })
}

async function approveReview() {
  saving.value = true
  try {
    await approveAiReplyJob(review.id, { answer: review.answer, note: review.note })
    ElMessage.success('已通过审核并进入待发送')
    review.visible = false
    await loadJobs()
  } finally {
    saving.value = false
  }
}

async function rejectReview() {
  try {
    await ElMessageBox.confirm('确认拒绝这条 AI 回复吗？', '拒绝任务', { type: 'warning' })
  } catch {
    return
  }
  saving.value = true
  try {
    await rejectAiReplyJob(review.id, { note: review.note })
    ElMessage.success('已拒绝')
    review.visible = false
    await loadJobs()
  } finally {
    saving.value = false
  }
}

function openResolve(row) {
  Object.assign(resolve, { visible: true, id: row.id, resolution: 'MARK_SENT', note: '' })
}

async function submitResolve() {
  saving.value = true
  try {
    await resolveAiReplyJob(resolve.id, { resolution: resolve.resolution, note: resolve.note })
    ElMessage.success('裁决已提交')
    resolve.visible = false
    await loadJobs()
  } finally {
    saving.value = false
  }
}

async function retryJob(row) {
  try {
    await ElMessageBox.confirm('重新生成需要再次调用 AiChat，确认继续吗？', '重试任务', { type: 'warning' })
  } catch {
    return
  }
  await retryAiReplyJob(row.id, {})
  ElMessage.success('已重新排队生成')
  await loadJobs()
}

async function cancelJob(row) {
  try {
    await ElMessageBox.confirm('取消后不会发送这条回复，确认取消吗？', '取消任务', { type: 'warning' })
  } catch {
    return
  }
  await cancelAiReplyJob(row.id, {})
  ElMessage.success('任务已取消')
  await loadJobs()
}

function switchTab(value) {
  if (tab.value === value) return
  tab.value = value
  onTabChange(value)
}

function onTabChange(value) {
  if (value === 'rule' && currentRuleTargetId.value) loadRule()
}

async function refresh() {
  if (tab.value === 'jobs') await loadJobs()
  else await loadRule()
}

onMounted(async () => {
  await loadGroups()
  await loadPrivateTargets()
  await loadAccounts()
  await loadPlatformUsers()
  await loadJobs()
})
</script>

<style scoped>
/* 顶部居中分段 Tab 切换栏 */
.ai-header-bar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--wxb-border-light);
}

.ai-header-actions {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 8px;
}

.segmented-tabs {
  position: relative;
  display: inline-grid;
  grid-template-columns: repeat(2, minmax(136px, 1fr));
  padding: 4px;
  border-radius: 14px;
  background: linear-gradient(180deg, #ebf1fc 0%, #f1f6fe 100%);
  border: 1px solid var(--wxb-border);
  box-shadow: inset 0 1px 2px rgba(15, 58, 141, 0.05);
}

.segmented-slider {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc((100% - 8px) / 2);
  border-radius: 10px;
  background: linear-gradient(180deg, #ffffff 0%, #f9fbff 100%);
  border: 1px solid rgba(29, 99, 237, 0.16);
  box-shadow: 0 3px 10px rgba(29, 99, 237, 0.14), 0 1px 2px rgba(15, 58, 141, 0.06);
  transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}

.segmented-slider.is-second {
  transform: translateX(100%);
}

.segmented-tab {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 36px;
  padding: 0 22px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-sm);
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.2s ease;
}

.segmented-tab:hover {
  color: var(--wxb-text-primary);
}

.segmented-tab.is-active {
  color: var(--wxb-primary);
  font-weight: 600;
}

.tab-icon {
  font-size: 16px;
}

.tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(29, 99, 237, 0.1);
  color: var(--wxb-primary);
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
}

/* 回复任务筛选栏 */
.jobs-filter-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

/* 群规则居中配置工作区 */
.rule-workspace {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.rule-selector-bar {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 16px;
  border-radius: var(--wxb-radius-md);
  background: rgba(247, 250, 255, 0.94);
  backdrop-filter: blur(8px);
  border: 1px solid var(--wxb-border-light);
  box-shadow: 0 2px 8px rgba(15, 58, 141, 0.04);
}

.rule-selector-left,
.rule-selector-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.selector-label {
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  color: var(--wxb-text-regular);
  white-space: nowrap;
}

.rule-empty-card {
  padding: 36px 20px;
  border: 1px dashed var(--wxb-border);
  border-radius: var(--wxb-radius-md);
  background: var(--wxb-bg-subtle);
}

.rule-hint {
  border-radius: var(--wxb-radius-md);
}

.rule-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.rule-top-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  align-items: stretch;
}

.rule-card {
  padding: 15px 18px;
  border-radius: var(--wxb-radius-md);
  background: var(--wxb-bg-surface);
  border: 1px solid var(--wxb-border-light);
  box-shadow: var(--wxb-shadow-card);
}

.rule-card-stretch {
  display: flex;
  flex-direction: column;
}

.rule-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--wxb-border-light);
}

.rule-card-accent {
  width: 4px;
  height: 15px;
  border-radius: 999px;
  background: linear-gradient(180deg, #3b82f6 0%, #1d63ed 100%);
  flex-shrink: 0;
}

.rule-card-title {
  font-size: var(--wxb-font-md);
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.rule-card-sub {
  margin-left: auto;
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-muted);
}

.rule-card-badge {
  margin-left: auto;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
  font-size: var(--wxb-font-xs);
  font-weight: 600;
}

/* 开关列表 */
.switch-group {
  display: flex;
  flex-direction: column;
  margin-bottom: 12px;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-sm);
  background: var(--wxb-bg-subtle);
  overflow: hidden;
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
  background: #ffffff;
}

.switch-row + .switch-row {
  border-top: 1px solid var(--wxb-border-light);
}

.switch-row.is-disabled {
  background: #fafcff;
}

.switch-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.switch-name {
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.switch-row.is-disabled .switch-name {
  color: var(--wxb-text-secondary);
}

.switch-desc {
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-muted);
  line-height: 1.4;
}

/* 表单字段 */
.rule-field {
  margin-bottom: 12px;
}

.rule-field-last {
  margin-bottom: 0;
}

.rule-field-grow {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.rule-field-grow :deep(.el-form-item__content) {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  flex-wrap: nowrap;
}

.keywords-textarea {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.keywords-textarea :deep(.el-textarea__inner) {
  flex: 1;
  min-height: 156px;
  line-height: 1.65;
}

.rule-form :deep(.el-form-item__label) {
  height: auto;
  margin-bottom: 6px;
  padding: 0;
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  color: var(--wxb-text-regular);
  line-height: 1.4;
}

.field-help {
  width: 100%;
  margin-top: 6px;
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-muted);
  line-height: 1.45;
}

/* 回复模式卡片式单选 */
.mode-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  width: 100%;
}

.mode-options :deep(.el-radio),
.mode-options :deep(.el-radio.is-bordered + .el-radio.is-bordered) {
  height: auto;
  margin: 0;
  padding: 10px 12px;
  align-items: flex-start;
  border-radius: var(--wxb-radius-sm);
  border-color: var(--wxb-border);
  background: #ffffff;
  transition: border-color 0.18s ease, background-color 0.18s ease;
}

.mode-options :deep(.el-radio.is-checked) {
  border-color: var(--wxb-primary);
  background: var(--wxb-primary-softer);
}

.mode-options :deep(.el-radio.is-disabled) {
  background: #fafcff;
  border-color: var(--wxb-border-light);
}

.mode-options :deep(.el-radio__input) {
  margin-top: 2px;
}

.mode-options :deep(.el-radio__label) {
  padding-left: 8px;
  white-space: normal;
  line-height: 1.4;
}

.mode-option-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mode-option-title {
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.mode-option-desc {
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-muted);
}

/* 频控与超时参数网格 */
.param-grid {
  display: grid;
  gap: 14px 16px;
}

.param-grid-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.param-grid-4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.param-divider {
  margin: 10px 0;
  border-top: 1px dashed var(--wxb-border-light);
}

.param-item {
  margin-bottom: 0;
}

.full-number {
  width: 100%;
}

/* 校验结果面板 */
.verify-panel {
  padding: 16px 18px;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  background: var(--wxb-bg-subtle);
}

.verify-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  color: var(--wxb-text-primary);
  margin-bottom: 12px;
}

.verify-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.verify-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: var(--wxb-radius-sm);
  background: #ffffff;
  border: 1px solid var(--wxb-border-light);
  flex-wrap: wrap;
}

.verify-code {
  min-width: 150px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: var(--wxb-font-xs);
  color: var(--wxb-text-primary);
}

.timeline-title {
  margin: 18px 0 12px;
  font-weight: 600;
}

.event-detail {
  margin-top: 4px;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
  word-break: break-all;
}

.review-form {
  margin-top: 14px;
}

@media (max-width: 960px) {
  .rule-top-grid {
    grid-template-columns: 1fr;
  }

  .param-grid-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .ai-header-bar {
    grid-template-columns: 1fr;
    justify-items: center;
  }

  .ai-header-spacer {
    display: none;
  }

  .ai-header-actions {
    justify-self: center;
  }

  .segmented-tabs {
    width: 100%;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .mode-options,
  .param-grid-3,
  .param-grid-4 {
    grid-template-columns: 1fr;
  }
}
</style>
