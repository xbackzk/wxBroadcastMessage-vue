import request from '@/utils/request'

export function getCommand(commandId) {
  return request({ url: `/v1/commands/${commandId}`, method: 'get', silent: true })
}
