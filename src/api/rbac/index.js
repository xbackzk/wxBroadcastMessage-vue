import request from '@/utils/request'

export function listRoles() {
  return request({ url: '/v1/rbac/roles', method: 'get' })
}

export function listPermissions() {
  return request({ url: '/v1/rbac/permissions', method: 'get' })
}

export function createRole(data) {
  return request({ url: '/v1/rbac/roles', method: 'post', data })
}

export function updateRole(id, data) {
  return request({ url: `/v1/rbac/roles/${id}`, method: 'put', data })
}

export function deleteRole(id) {
  return request({ url: `/v1/rbac/roles/${id}`, method: 'delete' })
}

export function getRolePermissions(id) {
  return request({ url: `/v1/rbac/roles/${id}/permissions`, method: 'get' })
}

export function saveRolePermissions(id, permissionIds) {
  return request({ url: `/v1/rbac/roles/${id}/permissions`, method: 'put', data: { permission_ids: permissionIds } })
}

export function listDepts() {
  return request({ url: '/v1/rbac/depts', method: 'get' })
}

export function createDept(data) {
  return request({ url: '/v1/rbac/depts', method: 'post', data })
}

export function updateDept(id, data) {
  return request({ url: `/v1/rbac/depts/${id}`, method: 'put', data })
}

export function deleteDept(id) {
  return request({ url: `/v1/rbac/depts/${id}`, method: 'delete' })
}

export function assignUserRoles(userId, roleIds) {
  return request({ url: `/v1/rbac/users/${userId}/roles`, method: 'put', data: { role_ids: roleIds } })
}
