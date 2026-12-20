import { getCommand } from '@/api/command'

/** 轮询异步设备命令直到 DONE / FAILED 或超时（返回 null） */
export async function pollCommand(commandId, { maxAttempts = 30, intervalMs = 2000 } = {}) {
  for (let i = 0; i < maxAttempts; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs))
    const latest = await getCommand(commandId)
    if (latest.state === 'DONE' || latest.state === 'FAILED') return latest
  }
  return null
}
