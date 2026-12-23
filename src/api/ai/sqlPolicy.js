import request from '@/utils/aiRequest'

/** 查询 AI 可查业务表白名单列表 */
export function listPolicyTables(enabled) {
  return request({
    url: '/ai/sql/policy/tables',
    method: 'get',
    params: enabled ? { enabled } : {}
  })
}

/** 新增或修改 AI 可查业务表策略 */
export function savePolicyTable(data) {
  return request({
    url: '/ai/sql/policy/tables',
    method: 'post',
    data
  })
}

/** 查询指定业务表下的字段安全与语义配置 */
export function listPolicyColumns(tableId) {
  return request({
    url: `/ai/sql/policy/tables/${tableId}/columns`,
    method: 'get'
  })
}

/** 一键同步物理表字段到 AI 字段安全配置 */
export function syncPolicyColumns(tableId) {
  return request({
    url: `/ai/sql/policy/tables/${tableId}/sync`,
    method: 'post'
  })
}

/** 批量保存字段权限、脱敏、允许角色与业务口径 */
export function batchSavePolicyColumns(data) {
  return request({
    url: '/ai/sql/policy/columns/batch',
    method: 'put',
    data
  })
}

/** 查询系统内启用角色列表 */
export function listPolicyRoles() {
  return request({
    url: '/ai/sql/policy/roles',
    method: 'get'
  })
}

/** 查询数据库中可接入的物理业务表清单 */
export function listDbTables() {
  return request({
    url: '/ai/sql/policy/db-tables',
    method: 'get'
  })
}

/** 查询指定物理表的字段元数据 */
export function listDbTableColumns(tableName) {
  return request({
    url: `/ai/sql/policy/db-tables/${tableName}/columns`,
    method: 'get'
  })
}
