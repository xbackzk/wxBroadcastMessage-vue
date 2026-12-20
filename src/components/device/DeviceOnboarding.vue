<template>
  <AppDialog
    :model-value="modelValue"
    title="设备接入向导"
    size="xl"
    :show-footer="false"
    :close-on-click-modal="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="onboarding-guide">
      <div class="guide-intro">
        <div>
          <div class="guide-title">手机接入电脑，按这 4 步走</div>
          <div class="guide-sub">全程只配置手机和电脑代理，不会发送任何微信消息；不需要改配置文件或敲开发命令。</div>
        </div>
        <StatusTag text="只操作主空间" type="success" effect="plain" dot />
      </div>

      <div class="flow-steps">
        <button
          v-for="(item, index) in steps"
          :key="item.title"
          type="button"
          class="flow-step"
          :class="{ active: step === index, done: step > index }"
          @click="step = index"
        >
          <span class="flow-index">{{ step > index ? '✓' : index + 1 }}</span>
          <span class="flow-text">
            <b>{{ item.title }}</b>
            <small>{{ item.desc }}</small>
          </span>
        </button>
      </div>

      <div class="guide-body">
        <!-- 1. 准备手机 -->
        <template v-if="step === 0">
          <el-alert
            type="warning"
            :closable="false"
            show-icon
            title="主空间保护：只操作 Android 主用户 u0 的微信"
            description="手机上的应用分身/双开（小米 XSpace 通常是用户 999）不会被读取、点击或截图；如果不小心切到分身，代理会停下来报错，不会碰你的大号。"
            class="guide-alert"
          />
          <div class="step-block">
            <div class="block-title">手机准备清单</div>
            <div class="check-list">
              <div class="check-item">
                <span class="check-num">1</span>
                <div>
                  <b>打开开发者选项</b>
                  <p>设置 → 我的设备 → 全部参数与信息 → 连续点击「OS版本」或「版本号」7 次，直到提示已进入开发者模式。</p>
                </div>
              </div>
              <div class="check-item">
                <span class="check-num">2</span>
                <div>
                  <b>打开 USB 调试相关开关</b>
                  <p>设置 → 更多设置 → 开发者选项，打开「USB 调试」「USB 安装」「USB 调试（安全设置）」。</p>
                </div>
              </div>
              <div class="check-item">
                <span class="check-num">3</span>
                <div>
                  <b>连接电脑并授权</b>
                  <p>用能传数据的 USB 线连接电脑；通知栏 USB 用途选「传输文件」；手机弹出「允许 USB 调试吗？」时勾选「始终允许」并点「允许」。</p>
                </div>
              </div>
              <div class="check-item">
                <span class="check-num">4</span>
                <div>
                  <b>保持主空间微信可用</b>
                  <p>解锁手机并保持亮屏，先切回主空间的微信；不要停留在手机分身里。</p>
                </div>
              </div>
            </div>
          </div>
          <div class="tip-box">
            下一步会在控制台登记设备并拿到设备令牌；如果还没有手机上的读取桥和 ADB Keyboard，接下来的电脑向导会检查并提示安装。
          </div>
        </template>

        <!-- 2. 登记设备 -->
        <template v-else-if="step === 1">
          <div class="step-block">
            <div class="block-title">选择这台手机对应的设备</div>
            <div class="device-picker">
              <el-select
                :model-value="selectedId"
                placeholder="请选择已登记的设备"
                style="width: 100%"
                :disabled="!devices.length"
                @update:model-value="chooseDevice"
              >
                <el-option
                  v-for="d in devices"
                  :key="d.id"
                  :label="`${d.name}（${d.account_label || '未绑定账号'} · ${d.online ? '在线' : '离线'}）`"
                  :value="d.id"
                />
              </el-select>
              <el-button type="primary" plain @click="emit('create-device')">新增设备</el-button>
              <el-button :disabled="!selectedDevice" @click="emit('refresh')">刷新</el-button>
            </div>
            <el-empty v-if="!devices.length" description="还没有登记设备，点击「新增设备」先绑定手机和微信账号" :image-size="64" />
            <template v-else-if="selectedDevice">
              <div class="device-summary">
                <div class="summary-main">
                  <span class="online-dot" :class="{ on: selectedDevice.online }" />
                  <span class="summary-name">{{ selectedDevice.name }}</span>
                  <StatusTag :text="selectedDevice.online ? (selectedDevice.status || '在线') : '离线'" :type="selectedDevice.online ? 'success' : 'info'" dot />
                </div>
                <div class="summary-grid">
                  <span>设备 ID</span><b class="mono">{{ selectedDevice.id }}</b>
                  <span>绑定账号</span><b>{{ selectedDevice.account_label || '—' }}</b>
                  <span>界面适配档</span><b class="mono">{{ selectedDevice.ui_profile_code || '—' }}</b>
                  <span>ADB 序列号</span><b class="mono">{{ selectedDevice.adb_serial || '—' }}</b>
                </div>
                <div class="summary-actions">
                  <el-button type="primary" @click="emit('show-token', selectedDevice)">查看设备令牌并复制配置</el-button>
                  <span class="muted">新增后会自动选中；一个账号只能绑定一台设备。运行电脑向导时会用到设备 ID 和令牌。</span>
                </div>
              </div>
            </template>
          </div>
        </template>

        <!-- 3. 启动电脑向导 -->
        <template v-else-if="step === 2">
          <div class="step-block">
            <div class="block-title">在连着手机的电脑上运行接入向导</div>
            <div class="download-panel">
              <div>
                <div class="download-title">第一步：下载设备代理包</div>
                <p class="muted">压缩包已经包含 device-agent 程序和手机读取桥 APK，不需要再去项目目录复制代码。下载后解压到任意文件夹。</p>
              </div>
              <el-button type="primary" @click="downloadPackage">下载设备代理包（zip）</el-button>
            </div>
            <div class="tip-box">
              解压后进入 <code>wx-agent/device-agent</code> 双击 setup。如果电脑上还没有 <code>agent.toml</code>，向导会依次询问三项：服务端地址（{{ agentBase }}）、设备 ID（就是设备列表里的数字 ID）和设备令牌（第 2 步「查看设备令牌」里复制）。已有配置时会自动保留，不需要重复输入。
            </div>
            <div class="os-grid">
              <div class="os-card">
                <div class="os-title">macOS</div>
                <p>解压后双击 <code>wx-agent/device-agent/setup.command</code>，首次会自动准备运行环境。</p>
                <p class="muted">以后启动：双击 <code>start-agent.command</code></p>
              </div>
              <div class="os-card">
                <div class="os-title">Windows</div>
                <p>解压后双击 <code>wx-agent/device-agent/setup.bat</code>，首次会自动准备运行环境。</p>
                <p class="muted">以后启动：双击 <code>start-agent.bat</code></p>
              </div>
            </div>
          </div>
          <div class="step-block">
            <div class="block-title">或者用命令行运行（在解压后的 wx-agent 目录）</div>
            <div class="command-row">
              <pre class="command-block"><code>cd device-agent
.venv/bin/python -m wxb_agent --config agent.toml --setup</code></pre>
              <el-button type="primary" plain @click="copyCommand">复制命令</el-button>
            </div>
            <p class="muted">不要关闭向导窗口：它会等待你在手机上点「允许 USB 调试」，然后自动完成配置，最后显示「✓ 全部检查通过」。</p>
          </div>
          <div class="step-block">
            <div class="block-title">电脑向导会自动做什么</div>
            <div class="auto-list">
              <span>自动查找 ADB</span>
              <span>等待手机授权和识别设备</span>
              <span>安装读取桥、开启随选朗读</span>
              <span>检查/启用 ADB Keyboard</span>
              <span>记录手机原输入法</span>
              <span>生成或更新 agent.toml（保留原令牌）</span>
              <span>读取一次控件树确认可读</span>
              <span>检查服务端连接</span>
            </div>
          </div>
        </template>

        <!-- 4. 测试上线 -->
        <template v-else>
          <div v-if="!selectedDevice" class="tip-box warning">
            还没有登记设备。请先回到第 2 步新增设备，再启动电脑向导。
          </div>
          <template v-else>
            <div class="device-summary compact">
              <div class="summary-main">
                <span class="online-dot" :class="{ on: selectedDevice.online }" />
                <span class="summary-name">{{ selectedDevice.name }}</span>
                <StatusTag :text="selectedDevice.online ? (selectedDevice.status || '在线') : '离线'" :type="selectedDevice.online ? 'success' : 'info'" dot />
              </div>
              <div class="summary-grid">
                <span>最后心跳</span><b class="mono">{{ selectedDevice.last_heartbeat_at || '—' }}</b>
                <span>适配档匹配</span>
                <b>
                  <StatusTag
                    v-if="selectedDevice.capabilities_json?.profile_supported === undefined"
                    text="未检测"
                    type="info"
                    effect="plain"
                  />
                  <StatusTag
                    v-else
                    :text="selectedDevice.capabilities_json.profile_supported ? '匹配' : '不匹配'"
                    :type="selectedDevice.capabilities_json.profile_supported ? 'success' : 'danger'"
                    effect="plain"
                  />
                </b>
                <span>手机 / 微信</span><b>{{ selectedDevice.model || '—' }} · {{ selectedDevice.wechat_version_name || '—' }}</b>
              </div>
            </div>

            <div class="probe-bar">
              <div>
                <b>连接测试</b>
                <span class="muted">让电脑代理实际检查 ADB、读取桥、随选朗读、ADB Keyboard 和微信控件树</span>
              </div>
              <el-button type="primary" :loading="probing[selectedDevice.id]" @click="emit('probe', selectedDevice.id)">
                {{ probing[selectedDevice.id] ? '测试中…' : '测试连接' }}
              </el-button>
            </div>

            <template v-if="currentProbe">
              <el-alert
                :type="currentProbe.loading ? 'info' : currentProbe.ok ? 'success' : 'error'"
                :closable="false"
                show-icon
                :title="currentProbe.title"
                class="guide-alert"
              />
              <KeyValueGrid v-if="!currentProbe.loading && probeItems.length" :items="probeItems" :columns="2" />
            </template>

            <div class="safety-panel">
              <div class="block-title">上线后的默认保护</div>
              <div class="safety-pills">
                <span>主空间 u0 锁定，拒绝分身 u999</span>
                <span>风控提示触发 RISK_STOP，暂停账号</span>
                <span>代理静默时段 22:00–08:00</span>
                <span>本机每日最多 40 次群访问</span>
                <span>推荐节奏档 survival（不改默认档）</span>
              </div>
              <p class="muted">如果测试提示离线：确认电脑上的代理正在运行，等心跳刷新后再点「刷新」；探针通过但代理没启动时，设备仍会显示离线。</p>
            </div>
          </template>
        </template>
      </div>

      <div class="guide-nav">
        <el-button :disabled="step === 0" @click="step -= 1">上一步</el-button>
        <span class="step-count">第 {{ step + 1 }} / {{ steps.length }} 步</span>
        <div class="spacer" />
        <el-button v-if="step < steps.length - 1" type="primary" @click="step += 1">下一步</el-button>
        <el-button v-else type="primary" @click="emit('update:modelValue', false)">完成</el-button>
      </div>
    </div>
  </AppDialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import AppDialog from '@/components/common/AppDialog.vue'
import StatusTag from '@/components/common/StatusTag.vue'
import KeyValueGrid from '@/components/common/KeyValueGrid.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  deviceId: { type: [Number, String], default: undefined },
  devices: { type: Array, default: () => [] },
  probing: { type: Object, default: () => ({}) },
  probe: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'update:deviceId', 'create-device', 'show-token', 'probe', 'refresh'])
const step = ref(0)

const steps = [
  { title: '准备手机', desc: '开启 USB 调试并授权' },
  { title: '登记设备', desc: '控制台绑定手机和账号' },
  { title: '启动电脑向导', desc: '自动配置手机和代理' },
  { title: '测试上线', desc: '连接测试通过并保持在线' }
]

const findingLabels = {
  ok: '结论',
  message: '说明',
  adb_ok: 'adb 可用',
  bridge_enabled: '读取桥已启用',
  select_to_speak_enabled: '系统随选朗读已启用',
  tree_readable: '微信控件树可读',
  adb_ime_available: 'ADB Keyboard 可用',
  keyguard_showing: '锁屏中',
  stay_awake: 'USB 常亮',
  wechat_version_name: '微信版本',
  wechat_version_code: '微信 versionCode',
  model: '机型',
  android_version: 'Android',
  rom_version: '系统版本',
  screen_width: '屏幕宽',
  screen_height: '屏幕高',
  font_scale: '字体缩放',
  dark_mode: '深色模式',
  profile_supported: '适配档匹配'
}

const agentBase = import.meta.env.VITE_AGENT_BASE_URL || 'http://127.0.0.1:8080'
const downloadUrl = `${import.meta.env.BASE_URL}downloads/wxb-agent.zip`

function downloadPackage() {
  window.location.href = downloadUrl
}

const selectedDevice = computed(() => props.devices.find((d) => d.id === props.deviceId) || props.devices[0] || null)
const selectedId = computed({
  get: () => selectedDevice.value?.id,
  set: (value) => emit('update:deviceId', value)
})
const currentProbe = computed(() => (props.probe && selectedDevice.value && props.probe.deviceId === selectedDevice.value.id ? props.probe : null))
const probeItems = computed(() => {
  const findings = currentProbe.value?.findings || {}
  return Object.entries(findings).map(([key, value]) => ({
    key,
    label: findingLabels[key] || key,
    value: typeof value === 'boolean' ? (value ? '是' : '否') : value === null || value === undefined || value === '' ? '—' : String(value),
    mono: true
  }))
})

function chooseDevice(value) {
  selectedId.value = value
}

async function copyCommand() {
  const command = 'cd device-agent\n.venv/bin/python -m wxb_agent --config agent.toml --setup'
  try {
    await navigator.clipboard.writeText(command)
    ElMessage.success('启动命令已复制')
  } catch {
    ElMessage.warning('当前浏览器不支持自动复制，请手动选中上面的命令')
  }
}
</script>

<style scoped>
.onboarding-guide {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.guide-intro {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.guide-title {
  font-size: var(--wxb-font-lg);
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.guide-sub {
  margin-top: 4px;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-sm);
  line-height: 1.6;
}

.flow-steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.flow-step {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px 11px;
  border: 1px solid var(--wxb-border);
  border-radius: var(--wxb-radius-md);
  background: #fff;
  text-align: left;
  cursor: pointer;
  color: var(--wxb-text-regular);
  transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
  min-width: 0;
}

.flow-step:hover {
  border-color: var(--wxb-border-hover);
  background: var(--wxb-primary-softer);
}

.flow-step.active {
  border-color: var(--wxb-primary);
  background: var(--wxb-primary-soft);
  box-shadow: var(--wxb-shadow-focus);
}

.flow-step.done {
  border-color: #b9e8d0;
  background: #f2fcf7;
}

.flow-index {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 700;
  color: var(--wxb-text-secondary);
  background: var(--wxb-bg-table-head);
}

.flow-step.active .flow-index {
  color: #fff;
  background: var(--wxb-primary);
}

.flow-step.done .flow-index {
  color: #fff;
  background: #12b76a;
}

.flow-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.flow-text b {
  font-size: var(--wxb-font-sm);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.flow-text small {
  color: var(--wxb-text-muted);
  font-size: var(--wxb-font-xs);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.guide-body {
  min-height: 270px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.guide-alert {
  border-radius: var(--wxb-radius-md);
}

.step-block {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.block-title {
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.check-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.check-item {
  display: flex;
  gap: 10px;
  padding: 11px 12px;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  background: var(--wxb-bg-subtle);
}

.check-num {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--wxb-primary-soft);
  color: var(--wxb-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 700;
}

.check-item b {
  display: block;
  font-size: var(--wxb-font-sm);
  margin-bottom: 3px;
}

.check-item p {
  margin: 0;
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-xs);
  line-height: 1.65;
}

.tip-box {
  padding: 10px 12px;
  border-radius: var(--wxb-radius-md);
  border: 1px solid var(--wxb-primary-border);
  background: var(--wxb-primary-softer);
  color: var(--wxb-text-regular);
  font-size: var(--wxb-font-sm);
  line-height: 1.6;
}

.download-panel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 12px 14px;
  border: 1px solid var(--wxb-primary-border);
  border-radius: var(--wxb-radius-md);
  background: var(--wxb-primary-softer);
}

.download-title {
  font-size: var(--wxb-font-sm);
  font-weight: 600;
  color: var(--wxb-text-primary);
  margin-bottom: 4px;
}

.download-panel .muted {
  margin: 0;
  display: block;
  font-size: var(--wxb-font-xs);
  line-height: 1.6;
}

.tip-box.warning {
  border-color: #f3d7a4;
  background: var(--el-color-warning-light-9);
}

.device-picker {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.device-summary {
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  background: #fff;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.device-summary.compact {
  background: var(--wxb-bg-subtle);
}

.summary-main {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.summary-name {
  font-weight: 600;
  color: var(--wxb-text-primary);
}

.summary-grid {
  display: grid;
  grid-template-columns: 100px minmax(0, 1fr) 100px minmax(0, 1fr);
  gap: 7px 10px;
  align-items: center;
  font-size: var(--wxb-font-sm);
}

.summary-grid > span {
  color: var(--wxb-text-secondary);
}

.summary-grid > b {
  color: var(--wxb-text-primary);
  word-break: break-word;
  font-weight: 500;
}

.summary-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.os-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.os-card {
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  padding: 12px 14px;
  background: var(--wxb-bg-subtle);
}

.os-title {
  font-weight: 600;
  color: var(--wxb-text-primary);
  margin-bottom: 5px;
}

.os-card p {
  margin: 4px 0 0;
  font-size: var(--wxb-font-sm);
  line-height: 1.6;
  color: var(--wxb-text-regular);
}

code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.92em;
  background: rgba(29, 99, 237, 0.07);
  color: #1e4fae;
  padding: 1px 4px;
  border-radius: 4px;
}

.command-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.command-block {
  flex: 1;
  margin: 0;
  padding: 11px 13px;
  border-radius: var(--wxb-radius-md);
  background: #0f1b33;
  color: #dbeafe;
  font-size: 12px;
  line-height: 1.7;
  overflow-x: auto;
}

.command-block code {
  background: transparent;
  color: inherit;
  padding: 0;
}

.auto-list {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.auto-list span,
.safety-pills span {
  padding: 5px 9px;
  border-radius: 999px;
  background: var(--wxb-primary-soft);
  color: #2454a6;
  font-size: var(--wxb-font-xs);
}

.probe-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 14px;
  border: 1px solid var(--wxb-border-light);
  border-radius: var(--wxb-radius-md);
  background: #fff;
}

.probe-bar b {
  display: block;
  margin-bottom: 3px;
}

.probe-bar .muted {
  font-size: var(--wxb-font-xs);
}

.safety-panel {
  border: 1px solid #cfe9db;
  background: #f4fcf8;
  border-radius: var(--wxb-radius-md);
  padding: 11px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.safety-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.safety-pills span {
  background: #e4f7ed;
  color: #176b47;
}

.safety-panel .muted {
  margin: 0;
  font-size: var(--wxb-font-xs);
  line-height: 1.6;
}

.guide-nav {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--wxb-border-light);
}

.step-count {
  color: var(--wxb-text-muted);
  font-size: var(--wxb-font-xs);
}

.guide-nav .spacer {
  flex: 1;
}

.muted {
  color: var(--wxb-text-secondary);
  font-size: var(--wxb-font-sm);
}

.online-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #cbd5e1;
  flex-shrink: 0;
}

.online-dot.on {
  background: var(--el-color-success);
  box-shadow: 0 0 0 3px rgba(18, 183, 106, 0.16);
}

@media (max-width: 720px) {
  .flow-steps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .check-list,
  .os-grid {
    grid-template-columns: 1fr;
  }

  .summary-grid {
    grid-template-columns: 88px minmax(0, 1fr);
  }

  .command-row,
  .probe-bar {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
