import { getToken } from '@/utils/storage'

/** 一条控制台连接盯一台手机：画面帧是二进制，其余都是 JSON 文本；断了自动重连，连上后服务端会先补发最后一帧、最近事件和最新镜像。
 * 令牌放在子协议头的第二个位置，不放在地址里。 */
export function createConsoleSocket(deviceId, handlers) {
  let socket = null
  let closedByUser = false
  let retry = 0
  let reconnectTimer = null
  let pingTimer = null

  function connect() {
    const base = import.meta.env.VITE_API_BASE_URL || '/api'
    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const host = base.startsWith('http') ? new URL(base).host : window.location.host
    let wsBase = import.meta.env.VITE_WS_BASE_URL || `${scheme}://${host}/ws`
    if (wsBase.startsWith('/')) wsBase = `${scheme}://${window.location.host}${wsBase}`
    wsBase = wsBase.replace(/\/$/, '')
    socket = new WebSocket(`${wsBase}/console?device_id=${deviceId}`, ['wxb.console', getToken()])
    socket.binaryType = 'arraybuffer'
    socket.onopen = () => {
      retry = 0
      handlers.onStatus?.('open')
      pingTimer = setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ op: 'ping' }))
      }, 25000)
    }
    socket.onmessage = (event) => {
      if (typeof event.data === 'string') {
        const message = JSON.parse(event.data)
        if (message.kind !== 'pong') handlers.onText?.(message)
      } else {
        handlers.onBinary?.(event.data, Date.now())
      }
    }
    socket.onclose = () => {
      clearInterval(pingTimer)
      handlers.onStatus?.('closed')
      if (!closedByUser) {
        reconnectTimer = setTimeout(connect, Math.min(15000, 1000 * 2 ** retry))
        retry += 1
      }
    }
    socket.onerror = () => {
      socket.close()
    }
  }

  connect()

  return {
    /** 离开页面时调用，之后不再重连 */
    close() {
      closedByUser = true
      clearTimeout(reconnectTimer)
      clearInterval(pingTimer)
      socket.close()
    }
  }
}
