<template>
  <div v-loading="loading" class="kb-image">
    <img
      v-if="resolvedUrl && !failed"
      :src="resolvedUrl"
      :alt="alt"
      :style="{ objectFit: fit }"
      @error="handleImageError"
    />
    <div v-else-if="!loading" class="image-error">
      <el-icon :size="28"><Picture /></el-icon>
      <span>{{ failed ? '图片加载失败' : '暂无图片' }}</span>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getKbMediaContent } from '@/api/ai/knowledge'
import { resolveAiAssetUrl } from '@/utils/aiRequest'

const props = defineProps({
  docId: { type: [Number, String], default: null },
  src: { type: String, default: '' },
  alt: { type: String, default: '安装示例图' },
  thumbnail: { type: Boolean, default: false },
  fit: { type: String, default: 'contain' }
})

const resolvedUrl = ref('')
const loading = ref(false)
const failed = ref(false)
let objectUrl = ''
let loadVersion = 0
let triedProtectedFallback = false

function revokeObjectUrl() {
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl)
    objectUrl = ''
  }
}

async function loadProtectedContent(version) {
  if (!props.docId) return
  const activeVersion = version || ++loadVersion
  loading.value = true
  failed.value = false
  try {
    const blob = await getKbMediaContent(props.docId, props.thumbnail)
    if (activeVersion !== loadVersion) return
    if (!blob || !blob.size) throw new Error('图片内容为空')
    objectUrl = URL.createObjectURL(blob)
    resolvedUrl.value = objectUrl
  } catch {
    if (activeVersion === loadVersion) {
      failed.value = true
      resolvedUrl.value = ''
    }
  } finally {
    if (activeVersion === loadVersion) loading.value = false
  }
}

function loadImage() {
  const version = ++loadVersion
  revokeObjectUrl()
  resolvedUrl.value = ''
  failed.value = false
  triedProtectedFallback = false
  if (props.src) {
    resolvedUrl.value = resolveAiAssetUrl(props.src)
    return
  }
  loadProtectedContent(version)
}

function handleImageError() {
  if (props.docId && !triedProtectedFallback) {
    triedProtectedFallback = true
    resolvedUrl.value = ''
    loadProtectedContent(++loadVersion)
  } else {
    failed.value = true
  }
}

watch(() => [props.src, props.docId, props.thumbnail], loadImage)
onMounted(loadImage)
onBeforeUnmount(() => {
  loadVersion++
  revokeObjectUrl()
})
</script>

<style scoped>
.kb-image {
  width: 100%;
  height: 100%;
  min-height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: var(--wxb-bg-subtle);
}

.kb-image img {
  display: block;
  width: 100%;
  height: 100%;
}

.image-error {
  min-height: 100px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--wxb-text-muted);
  font-size: var(--wxb-font-xs);
}
</style>
