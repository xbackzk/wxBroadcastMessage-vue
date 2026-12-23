import request from '@/utils/aiRequest'

/**
 * 兼容 ERP 侧字典与部门树查询；当当前控制台后端未提供这些接口时静默降级为默认值
 */
export function getAiDicts(dictType) {
  return request({
    url: `/system/dict/data/type/${dictType}`,
    method: 'get',
    silent: true
  })
}

export function getAiDeptTreeselect() {
  return request({
    url: '/system/dept/treeselect',
    method: 'get',
    silent: true
  })
}
