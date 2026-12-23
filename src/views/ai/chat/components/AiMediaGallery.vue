<template>
  <div class="media-answer-section">
    <div class="media-answer-heading">
      <el-icon><VideoCamera v-if="hasVideo" /><Picture v-else /></el-icon>
      <span>安装示例（{{ media.length }}）</span>
    </div>

    <div class="media-answer-grid" :class="{ 'is-single': media.length === 1 }">
      <div
        v-for="item in media"
        :key="item.docId"
        class="media-answer-card"
        :class="{ 'is-video-card': item.mediaType === 'VIDEO' }"
        @click="openPreview(item)"
      >
        <div class="media-thumb-wrap">
          <video
            v-if="item.mediaType === 'VIDEO' && media.length === 1"
            :src="absoluteUrl(item.url)"
            :poster="absoluteUrl(item.thumbnailUrl)"
            controls
            preload="metadata"
            class="single-video"
            @click.stop
          />
          <KbImage
            v-else
            :doc-id="item.docId"
            :src="item.thumbnailUrl || ''"
            alt="安装示例"
            thumbnail
            :fit="media.length === 1 ? 'contain' : 'cover'"
          />
          <span v-if="item.mediaType === 'VIDEO'" class="video-badge">
            <el-icon><VideoPlay /></el-icon>
            <span>{{ formatDuration(item.durationSeconds) }}</span>
          </span>
          <span v-if="item.mediaType !== 'VIDEO'" class="zoom-hint">
            <el-icon><ZoomIn /></el-icon>
            <span>查看原图</span>
          </span>
        </div>

        <div v-if="item.mediaType !== 'VIDEO'" class="media-card-body">
          <div class="media-card-title" :title="item.title">{{ item.title }}</div>
          <div v-if="metadataText(item)" class="media-card-meta">{{ metadataText(item) }}</div>
          <div v-if="item.description" class="media-card-desc">{{ item.description }}</div>
          <div v-if="media.length === 1" class="media-card-action">
            <el-icon><ZoomIn /></el-icon>
            <span>点击查看高清原图</span>
          </div>
        </div>
      </div>
    </div>

    <AppDialog
      v-model="previewVisible"
      :title="activeMedia?.title || '安装示例预览'"
      size="xxl"
      :show-footer="false"
      @closed="activeMedia = null"
    >
      <div class="preview-layout" :class="{ 'has-side-list': media.length > 1 }">
        <div v-if="activeMedia" class="preview-main">
          <video
            v-if="activeMedia.mediaType === 'VIDEO'"
            :key="activeMedia.docId"
            :src="absoluteUrl(activeMedia.url)"
            :poster="absoluteUrl(activeMedia.thumbnailUrl)"
            controls
            preload="metadata"
            class="preview-video"
          />
          <div v-else :key="activeMedia.docId" class="original-image-wrap">
            <KbImage :doc-id="activeMedia.docId" :src="activeMedia.url || ''" alt="安装示例" />
          </div>
          <div v-if="metadataText(activeMedia)" class="preview-meta">{{ metadataText(activeMedia) }}</div>
          <div v-if="activeMedia.description" class="preview-description">{{ activeMedia.description }}</div>
        </div>

        <div v-if="media.length > 1" class="preview-side-list">
          <button
            v-for="(item, index) in media"
            :key="item.docId"
            type="button"
            class="side-media-item"
            :class="{ 'is-active': activeMedia && activeMedia.docId === item.docId }"
            @click.stop="activeMedia = item"
          >
            <span class="side-thumb-wrap">
              <KbImage :doc-id="item.docId" :src="item.thumbnailUrl || ''" alt="安装示例" thumbnail fit="cover" />
              <span v-if="item.mediaType === 'VIDEO'" class="side-video-badge">
                <el-icon><VideoPlay /></el-icon>
                <span>{{ formatDuration(item.durationSeconds) }}</span>
              </span>
            </span>
            <span class="side-index">示例 {{ index + 1 }}</span>
          </button>
        </div>
      </div>
    </AppDialog>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import AppDialog from '@/components/common/AppDialog.vue'
import KbImage from '@/views/ai/knowledge/components/KbImage.vue'
import { resolveAiAssetUrl } from '@/utils/aiRequest'

const props = defineProps({
  media: { type: Array, default: () => [] }
})

const previewVisible = ref(false)
const activeMedia = ref(null)

const hasVideo = computed(() => props.media.some((item) => item.mediaType === 'VIDEO'))

function absoluteUrl(url) {
  return resolveAiAssetUrl(url)
}

function openPreview(item) {
  if (item.mediaType === 'VIDEO' && props.media.length === 1) return
  activeMedia.value = item
  previewVisible.value = true
}

function metadataText(item) {
  return [item.vehicleBrand, item.vehicleModel, item.vehicleYear, item.productModel, item.installPosition]
    .filter(Boolean)
    .join(' · ')
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}
</script>

<style scoped>
.media-answer-section {
  margin: 4px 0 14px;
}

.media-answer-heading {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  color: var(--wxb-text-regular);
  font-size: var(--wxb-font-sm);
  font-weight: 600;
}

.media-answer-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.media-answer-grid.is-single {
  grid-template-columns: minmax(0, 1fr);
}

.media-answer-grid.is-single .media-answer-card {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(240px, 0.8fr);
}

.media-answer-grid.is-single .media-answer-card.is-video-card {
  display: block;
}

.media-answer-grid.is-single .is-video-card .media-thumb-wrap {
  height: 360px;
  border-right: none;
}

.media-answer-grid.is-single .media-thumb-wrap {
  height: 280px;
  border-right: 1px solid var(--wxb-border-light);
}

.media-answer-grid.is-single .media-card-body {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 20px;
}

.media-answer-grid.is-single .media-card-title {
  font-size: var(--wxb-font-md);
  line-height: 1.5;
  text-overflow: unset;
  white-space: normal;
  word-break: break-word;
}

.media-answer-grid.is-single .media-card-meta {
  margin-top: 10px;
  font-size: var(--wxb-font-sm);
  line-height: 1.65;
}

.media-answer-grid.is-single .media-card-desc {
  margin-top: 10px;
  font-size: var(--wxb-font-sm);
  -webkit-line-clamp: 5;
}

.media-answer-card {
  overflow: hidden;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  background: #ffffff;
  cursor: pointer;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.media-answer-card:hover {
  border-color: var(--wxb-primary-border);
  box-shadow: var(--wxb-shadow-card);
}

.media-thumb-wrap {
  position: relative;
  height: 190px;
  overflow: hidden;
  background: #0f172a;
}

.single-video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #000000;
  cursor: default;
}

.video-badge {
  position: absolute;
  left: 8px;
  top: 8px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 6px;
  color: #ffffff;
  background: rgba(15, 23, 42, 0.72);
  font-size: 11px;
  pointer-events: none;
}

.zoom-hint {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 6px;
  color: #ffffff;
  background: rgba(15, 23, 42, 0.7);
  font-size: 11px;
  opacity: 0;
  transition: opacity 0.15s ease;
  pointer-events: none;
}

.media-answer-card:hover .zoom-hint {
  opacity: 1;
}

.media-card-body {
  padding: 10px 12px;
}

.media-card-title {
  overflow: hidden;
  color: var(--wxb-text-primary);
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.media-card-meta {
  margin-top: 4px;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
}

.media-card-desc {
  display: -webkit-box;
  margin-top: 5px;
  overflow: hidden;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
  line-height: 1.55;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.media-card-action {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 16px;
  color: var(--wxb-primary);
  font-size: var(--wxb-font-xs);
  font-weight: 500;
}

.preview-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}

.preview-layout.has-side-list {
  grid-template-columns: minmax(0, 1fr) 154px;
}

.preview-main {
  min-width: 0;
}

.original-image-wrap {
  height: 54vh;
  min-height: 240px;
  max-height: 540px;
  border-radius: var(--wxb-radius-sm);
  overflow: hidden;
  border: 1px solid var(--wxb-border-light);
}

.preview-video {
  display: block;
  width: 100%;
  max-height: 62vh;
  border-radius: var(--wxb-radius-sm);
  background: #000000;
}

.preview-meta {
  margin-top: 12px;
  color: var(--wxb-text-regular);
  font-size: var(--wxb-font-sm);
  font-weight: 500;
}

.preview-description {
  margin-top: 8px;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-sm);
  line-height: 1.7;
  white-space: pre-wrap;
}

.preview-side-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 62vh;
  padding-right: 4px;
  overflow-y: auto;
}

.side-media-item {
  display: block;
  width: 100%;
  padding: 5px;
  border: 2px solid transparent;
  border-radius: var(--wxb-radius-sm);
  background: var(--wxb-bg-subtle);
  cursor: pointer;
  text-align: center;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.side-media-item.is-active {
  border-color: var(--wxb-primary);
  background: var(--wxb-primary-soft);
}

.side-thumb-wrap {
  position: relative;
  display: block;
  height: 102px;
  overflow: hidden;
  border-radius: 5px;
  background: #0f172a;
}

.side-video-badge {
  position: absolute;
  left: 5px;
  bottom: 5px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 5px;
  border-radius: 4px;
  color: #ffffff;
  background: rgba(15, 23, 42, 0.75);
  font-size: 10px;
}

.side-index {
  display: block;
  padding: 5px 0 2px;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
}

@media (max-width: 680px) {
  .media-answer-grid {
    grid-template-columns: 1fr;
  }

  .media-answer-grid.is-single .media-answer-card {
    grid-template-columns: 1fr;
  }

  .media-answer-grid.is-single .media-thumb-wrap,
  .media-answer-grid.is-single .is-video-card .media-thumb-wrap {
    height: 220px;
    border-right: none;
  }

  .media-answer-grid.is-single .media-card-body {
    padding: 14px;
  }

  .preview-layout.has-side-list {
    grid-template-columns: 1fr;
  }

  .preview-side-list {
    flex-direction: row;
    max-height: none;
    padding: 4px 0 0;
    overflow-x: auto;
  }

  .side-media-item {
    flex: 0 0 120px;
  }

  .side-thumb-wrap {
    height: 78px;
  }
}
</style>
