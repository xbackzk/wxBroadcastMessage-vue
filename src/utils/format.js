/** 后端时间都是 yyyy-MM-dd HH:mm:ss，空值显示成 —，长名单截断显示 */
export function fmtTime(value) {
  return value || '—'
}

/** 表格空值兜底，统一显示成 —，保持列表视觉整齐 */
export function fmtText(value) {
  return value === null || value === undefined || value === '' ? '—' : String(value)
}

export function fmtBytes(bytes) {
  if (bytes === null || bytes === undefined) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function fmtDuration(ms) {
  if (ms === null || ms === undefined) return '—'
  const seconds = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h} 小时 ${m} 分`
  if (m > 0) return `${m} 分 ${s} 秒`
  return `${s} 秒`
}

export function shortSha(sha) {
  return sha ? sha.slice(0, 8) : '—'
}

/** 把 JSON 参数对象压成一行给人看的摘要，比如节奏档的三个等待点 */
export function waitSummary(spec) {
  if (!spec) return '—'
  return `${Math.round(spec.min_ms / 1000)}–${Math.round(spec.max_ms / 1000)} 秒（均值 ${Math.round(spec.mean_ms / 1000)} 秒）`
}
