import request, { getAiApiBaseUrl } from '@/utils/aiRequest'
import { getToken } from '@/utils/storage'

/** 查询当前用户历史对话会话列表 */
export function listChatSessions() {
  return request({
    url: '/api/v1/chat/sessions',
    method: 'get'
  })
}

/** 删除指定会话 */
export function deleteChatSession(sessionId) {
  return request({
    url: `/api/v1/chat/sessions/${sessionId}`,
    method: 'delete'
  })
}

/** 获取会话下的历史消息列表 */
export function listChatMessages(sessionId) {
  return request({
    url: `/api/v1/chat/sessions/${sessionId}/messages`,
    method: 'get'
  })
}

/** 提交点赞/点踩反馈 */
export function submitChatFeedback(data) {
  return request({
    url: '/api/v1/chat/feedback',
    method: 'post',
    data
  })
}

/** 导出结构化查询表格为 Excel */
export async function exportChatTable(messageId) {
  const baseApi = getAiApiBaseUrl()
  const token = getToken()
  const headers = {}
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  const response = await fetch(`${baseApi}/api/v1/chat/messages/${messageId}/export`, {
    method: 'POST',
    headers
  })
  if (!response.ok) {
    let message = `导出失败 (${response.status})`
    try {
      const data = await response.json()
      if (data && data.msg) {
        message = data.msg
      }
    } catch {
      // 非 JSON 错误响应使用 HTTP 状态提示
    }
    throw new Error(message)
  }
  const disposition = response.headers.get('Content-Disposition') || ''
  const encodedName = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
  return {
    blob: await response.blob(),
    filename: encodedName ? decodeURIComponent(encodedName[1]) : 'AI查询结果.xlsx'
  }
}

/** 发起流式对话（使用 fetch + ReadableStream 携带 Bearer Token） */
export async function streamAiChat(options) {
  const url = `${getAiApiBaseUrl()}/api/v1/chat/stream`
  const token = getToken()
  const headers = {
    'Content-Type': 'application/json; charset=UTF-8'
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  let response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(options.payload || {}),
      signal: options.signal
    })
  } catch (err) {
    if (err && err.name === 'AbortError') return
    options.onError?.('网络请求异常，请检查连接后重试')
    return
  }

  if (!response.ok) {
    if (response.status === 401) {
      options.onError?.('登录状态已过期或 AI 服务鉴权未通过，请刷新重试')
      return
    }
    options.onError?.(`请求失败 (${response.status})`)
    return
  }

  if (!response.body || !response.body.getReader) {
    options.onError?.('当前浏览器不支持流式读取响应')
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''

  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) {
        if (buffer.trim()) {
          dispatchSseBlock(buffer, options.onEvent)
        }
        break
      }
      buffer += decoder.decode(chunk.value, { stream: true }).replace(/\r\n/g, '\n')
      let boundary = buffer.indexOf('\n\n')
      while (boundary !== -1) {
        const block = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)
        if (block.trim()) {
          dispatchSseBlock(block, options.onEvent)
        }
        boundary = buffer.indexOf('\n\n')
      }
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return
    options.onError?.('流式传输中断，请重试')
  }
}

function dispatchSseBlock(block, onEvent) {
  const lines = block.split('\n')
  let eventName = 'message'
  const dataLines = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trim())
    }
  }
  if (!dataLines.length || !onEvent) return
  const rawData = dataLines.join('\n')
  try {
    onEvent(eventName, JSON.parse(rawData))
  } catch {
    onEvent(eventName, { message: rawData })
  }
}
