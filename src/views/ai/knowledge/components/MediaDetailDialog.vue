<template>
  <AppDialog
    :model-value="modelValue"
    :title="document ? document.title : '安装媒体'"
    size="xl"
    :show-footer="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="document" v-loading="saving" class="media-detail-layout">
      <div class="detail-media-wrap">
        <KbImage
          v-if="document.mediaType === 'IMAGE' || document.sourceType === 'IMAGE'"
          :doc-id="document.id"
          :alt="document.title"
        />
        <template v-else-if="document.sourceType === 'VIDEO'">
          <video
            v-if="document.parseStatus === 'READY' && playbackUrl"
            :src="playbackUrl"
            :poster="coverUrl"
            controls
            preload="metadata"
            class="detail-video"
          >
            您的浏览器不支持视频播放
          </video>
          <div v-else v-loading="loadingMedia" class="video-processing">
            <el-icon :size="34">
              <Warning v-if="document.parseStatus === 'FAILED'" />
              <VideoCamera v-else />
            </el-icon>
            <span>
              {{ document.parseStatus === 'FAILED' ? (document.errorMsg || '视频转码失败') : '视频正在转码，完成后即可播放' }}
            </span>
          </div>
        </template>
      </div>

      <div class="detail-info">
        <template v-if="!editing">
          <div class="detail-status-row">
            <StatusTag
              :text="document.isEnabled === 0 ? 'AI 检索已停用' : 'AI 检索已启用'"
              :type="document.isEnabled === 0 ? 'info' : 'success'"
              dot
            />
            <span class="mono muted">
              {{
                document.mediaType === 'VIDEO'
                  ? formatDuration(document.durationSeconds)
                  : `${document.width || 0} × ${document.height || 0}`
              }}
            </span>
          </div>

          <dl class="metadata-list">
            <div v-for="item in metadataRows" :key="item.label">
              <dt>{{ item.label }}</dt>
              <dd>{{ item.value || '未填写' }}</dd>
            </div>
          </dl>

          <div class="description-block">
            <div class="description-label">安装说明</div>
            <div class="description-text">{{ document.description || '暂无安装说明' }}</div>
          </div>
        </template>

        <template v-else>
          <el-input v-model.trim="form.title" maxlength="190" placeholder="媒体标题" class="edit-title" />
          <MediaMetadataFields v-model="form" />
          <div class="enabled-switch-row">
            <span>允许 AI 检索</span>
            <el-switch v-model="form.isEnabled" :active-value="1" :inactive-value="0" />
          </div>
        </template>
      </div>
    </div>

    <template #footer>
      <div class="media-footer">
        <el-button @click="emit('update:modelValue', false)">关闭</el-button>
        <el-button v-if="canManage && !editing" type="primary" @click="editing = true">编辑信息</el-button>
        <template v-if="editing">
          <el-button :disabled="saving" @click="cancelEdit">取消编辑</el-button>
          <el-button type="primary" :loading="saving" @click="save">保存</el-button>
        </template>
      </div>
    </template>
  </AppDialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'
import { getKbMediaAccess, updateKbMedia } from '@/api/ai/knowledge'
import { resolveAiAssetUrl } from '@/utils/aiRequest'
import KbImage from './KbImage.vue'
import MediaMetadataFields from './MediaMetadataFields.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  document: { type: Object, default: null },
  canManage: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue', 'saved'])

function emptyForm() {
  return {
    title: '',
    vehicleBrand: '',
    vehicleModel: '',
    vehicleYear: '',
    productModel: '',
    installPosition: '',
    description: '',
    tags: '',
    stepNo: 0,
    isEnabled: 1
  }
}

const editing = ref(false)
const saving = ref(false)
const loadingMedia = ref(false)
const playbackUrl = ref('')
const coverUrl = ref('')
const form = ref(emptyForm())

const metadataRows = computed(() => {
  const doc = props.document || {}
  return [
    { label: '媒体类型', value: doc.mediaType === 'VIDEO' ? '安装视频' : '安装图片' },
    { label: '车辆品牌', value: doc.vehicleBrand },
    { label: '车型', value: doc.vehicleModel },
    { label: '年款', value: doc.vehicleYear },
    { label: '产品型号', value: doc.productModel },
    { label: '安装位置', value: doc.installPosition },
    { label: '检索标签', value: doc.tags },
    { label: '步骤序号', value: doc.stepNo ? String(doc.stepNo) : '' }
  ]
})

function formFromDocument() {
  return { ...emptyForm(), ...(props.document || {}) }
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

watch(
  () => props.modelValue,
  (val) => {
    if (!val) {
      playbackUrl.value = ''
      coverUrl.value = ''
      return
    }
    editing.value = false
    form.value = formFromDocument()
    if (props.document && props.document.sourceType === 'VIDEO' && props.document.parseStatus === 'READY') {
      loadingMedia.value = true
      Promise.all([
        getKbMediaAccess(props.document.id, 'playback'),
        getKbMediaAccess(props.document.id, 'thumbnail')
      ])
        .then(([playback, cover]) => {
          playbackUrl.value = resolveAiAssetUrl(playback?.data?.url)
          coverUrl.value = resolveAiAssetUrl(cover?.data?.url)
        })
        .catch(() => {})
        .finally(() => {
          loadingMedia.value = false
        })
    }
  }
)

function cancelEdit() {
  editing.value = false
  form.value = formFromDocument()
}

async function save() {
  if (!form.value.title || !form.value.title.trim()) {
    ElMessage.warning('请填写媒体标题')
    return
  }
  saving.value = true
  try {
    const data = {
      title: form.value.title.trim(),
      vehicleBrand: form.value.vehicleBrand || '',
      vehicleModel: form.value.vehicleModel || '',
      vehicleYear: form.value.vehicleYear || '',
      productModel: form.value.productModel || '',
      installPosition: form.value.installPosition || '',
      description: form.value.description || '',
      tags: form.value.tags || '',
      stepNo: form.value.stepNo || 0,
      isEnabled: form.value.isEnabled
    }
    await updateKbMedia(props.document.id, data)
    Object.assign(props.document, data)
    editing.value = false
    ElMessage.success('媒体信息已保存')
    emit('saved')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.media-detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(260px, 1fr);
  gap: 18px;
}

.detail-media-wrap {
  height: 460px;
  overflow: hidden;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  background: #0f172a;
}

.detail-video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #000000;
}

.video-processing {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 20px;
  color: #cbd5e1;
  text-align: center;
}

.detail-info {
  min-width: 0;
}

.detail-status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.metadata-list {
  margin: 0;
}

.metadata-list > div {
  display: grid;
  grid-template-columns: 78px minmax(0, 1fr);
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--wxb-border-light);
  font-size: var(--wxb-font-sm);
}

.metadata-list dt {
  color: var(--wxb-text-muted);
}

.metadata-list dd {
  margin: 0;
  color: var(--wxb-text-primary);
  word-break: break-word;
}

.description-block {
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: var(--wxb-radius-sm);
  background: var(--wxb-bg-subtle);
  border: 1px solid var(--wxb-border-light);
}

.description-label {
  margin-bottom: 6px;
  color: var(--wxb-text-regular);
  font-size: var(--wxb-font-sm);
  font-weight: 600;
}

.description-text {
  max-height: 140px;
  overflow-y: auto;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-sm);
  line-height: 1.65;
  white-space: pre-wrap;
}

.edit-title {
  margin-bottom: 12px;
}

.enabled-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  padding: 8px 12px;
  border-radius: var(--wxb-radius-sm);
  background: var(--wxb-bg-subtle);
  border: 1px solid var(--wxb-border-light);
  color: var(--wxb-text-regular);
  font-size: var(--wxb-font-sm);
}

.media-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 760px) {
  .media-detail-layout {
    grid-template-columns: 1fr;
  }

  .detail-media-wrap {
    height: 320px;
  }
}
</style>
