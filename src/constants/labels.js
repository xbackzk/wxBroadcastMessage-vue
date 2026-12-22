export const ENVIRONMENT = {
  prod: { text: '生产', type: 'danger' },
  test: { text: '测试', type: 'success' }
}

export const ROLE = {
  ADMIN: { text: '管理员', type: 'primary' },
  OPERATOR: { text: '运营', type: 'success' },
  VIEWER: { text: '只读', type: 'info' }
}

export const DEVICE_STATUS = {
  OFFLINE: { text: '离线', type: 'info' },
  IDLE: { text: '空闲', type: 'success' },
  BUSY: { text: '执行中', type: 'warning' },
  PAUSED: { text: '已暂停', type: 'warning' },
  DISABLED: { text: '已停用', type: 'info' }
}

export const UI_PROFILE_STATE = {
  DRAFT: { text: '草稿', type: 'info' },
  VERIFIED: { text: '已验证', type: 'success' },
  DEPRECATED: { text: '已废弃', type: 'warning' }
}

export const BATCH_DOC = {
  READY: { text: '就绪', type: 'success' },
  MISSING: { text: '缺文件', type: 'danger' },
  ERROR: { text: '导出失败', type: 'danger' },
  NO_DATA: { text: '无数据', type: 'info' }
}

export const ACCOUNT = {
  ACTIVE: { text: '正常', type: 'success' },
  PAUSED_OPERATOR: { text: '运营暂停', type: 'warning' },
  PAUSED_RISK: { text: '风险暂停', type: 'danger' },
  DISABLED: { text: '已停用', type: 'info' }
}

export const CAMPAIGN = {
  RUNNING: { text: '进行中', type: 'primary' },
  PAUSED_OPERATOR: { text: '运营暂停', type: 'warning' },
  PAUSED_RISK: { text: '风险暂停', type: 'danger' },
  COMPLETED: { text: '全部完成', type: 'success' },
  PARTIAL: { text: '部分完成', type: 'info' },
  FAILED_SYSTEM: { text: '全部失败', type: 'danger' },
  CANCELLED: { text: '已取消', type: 'info' }
}

export const VISIT = {
  READY: { text: '排队中', type: 'info' },
  LEASED: { text: '已领任务', type: 'primary' },
  STAGING: { text: '推送文件', type: 'primary' },
  RUNNING: { text: '执行中', type: 'primary' },
  WAITING_RETRY: { text: '等待重试', type: 'warning' },
  DONE: { text: '完成', type: 'success' },
  PARTIAL: { text: '部分发出', type: 'warning' },
  MANUAL_HOLD: { text: '待人工处理', type: 'danger' },
  CANCELLED: { text: '已取消', type: 'info' }
}

export const DELIVERY = {
  PENDING: { text: '待发送', type: 'info' },
  TEXT_INTENT: { text: '正在发文字', type: 'primary' },
  TEXT_SENT: { text: '文字已发，待发文件', type: 'primary' },
  FILE_INTENT: { text: '正在发文件', type: 'primary' },
  SENT: { text: '已发送', type: 'success' },
  BLOCKED_PRE_SEND: { text: '发送前拦截', type: 'warning' },
  NO_DATA_SKIPPED: { text: '无数据跳过', type: 'info' },
  PARTIAL_TEXT_ONLY: { text: '只有文字发出', type: 'danger' },
  UNCERTAIN: { text: '结果不确定', type: 'danger' },
  MANUAL_HOLD: { text: '待人工处理', type: 'danger' },
  CANCELLED: { text: '已取消', type: 'info' },
  FAILED_TERMINAL: { text: '人工放弃', type: 'info' }
}

export const DELIVERY_FILE = {
  PENDING: '待发送',
  INTENT: '正在发',
  SENT_CONFIRMED: '已发出',
  FAILED_CONFIRMED: '发送失败',
  UNCERTAIN: '结果不确定'
}

export const BATCH = {
  RECEIVING: { text: '接收中', type: 'primary' },
  READY: { text: '已封存', type: 'success' },
  REJECTED: { text: '已拒绝', type: 'danger' }
}

export const REPORT_FILE = {
  REGISTERED: { text: '待上传内容', type: 'warning' },
  VERIFIED: { text: '已校验', type: 'success' },
  CORRUPTED: { text: '校验不过', type: 'danger' }
}

export const DEVICE_FILE = {
  PENDING: { text: '待核对', type: 'warning' },
  LOCAL_VERIFIED: { text: '手机上已就绪', type: 'success' },
  HASH_MISMATCH: { text: '手机上文件不一致', type: 'danger' },
  NOT_FOUND: { text: '手机上找不到', type: 'danger' }
}

export const STEP = {
  PLANNED: '计划',
  SKIP: '发送前跳过',
  FILE_STAGED: '文件核对',
  ACCEPTED: '领到任务',
  NAVIGATED: '进入群聊',
  MENTION_SKIPPED: '跳过 @',
  TEXT_INTENT: '准备发文字',
  TEXT_SENT: '文字已发出',
  TEXT_NOT_SENT: '文字确认未发出',
  TEXT_UNCERTAIN: '文字结果不确定',
  FILE_INTENT: '准备发文件',
  FILE_SENT: '文件已发出',
  FILE_FAILED: '文件发送失败',
  FILE_UNCERTAIN: '文件结果不确定',
  ABORTED: '预检失败中止',
  PAUSED: '在安全边界暂停',
  RISK_STOP: '风控停止',
  VISIT_FINISHED: '这次访问结束',
  LEASE_EXPIRED: '租约过期对账',
  DEVICE_NOT_READY: '手机没就绪',
  PRECHECK_FAILED: '定时前检查没过',
  LONG_BREAK: '长休息',
  MANUAL_RESOLUTION: '人工裁决'
}

export const EVENT_STATE = {
  INFO: { text: '记录', type: 'info' },
  CONFIRMED: { text: '已确认', type: 'success' },
  FAILED: { text: '失败', type: 'danger' },
  UNCERTAIN: { text: '不确定', type: 'danger' },
  REJECTED: { text: '被服务端拒绝', type: 'warning' }
}

export const ERROR = {
  GROUP_NOT_FOUND: '搜不到这个群',
  GROUP_AMBIGUOUS: '搜到多个同名群',
  TITLE_MISMATCH: '进群后标题对不上',
  MENTION_NOT_FOUND: '@ 选择器里找不到这个昵称',
  MENTION_AMBIGUOUS: '@ 选择器里有多个人叫这个昵称',
  NO_RESPONSIBLE_CONTACT: '这个群 × 机构没有启用的负责人',
  DRAFT_MISMATCH: '输入框里的草稿和预期不一致',
  FILE_MISSING: '这一批里缺这个机构的文件',
  FILE_HASH_MISMATCH: '文件哈希不对',
  FILE_AMBIGUOUS: '手机上同名文件分不清',
  PICKER_FILE_NOT_FOUND: '文件选择器里找不到文件',
  PICKER_UNSUPPORTED: '这个微信版本的文件选择器不支持',
  TEXT_NOT_SENT: '文字没发出去',
  TEXT_SEND_UNCERTAIN: '点了发送但没看到文字气泡',
  FILE_SEND_UNCERTAIN: '点了发送但没看到文件气泡',
  WRONG_PAGE: '页面不对',
  PROFILE_UNSUPPORTED: '适配档不支持当前微信版本',
  WECHAT_VERSION_CHANGED: '微信版本变了',
  ACCESSIBILITY_LOST: '无障碍读取失效',
  APP_INTERRUPTED: '微信被系统或别的界面打断',
  RISK_PROMPT: '出现风控提示',
  RETRIES_EXHAUSTED: '重试次数用完',
  CAMPAIGN_CANCELLED: '活动已取消',
  MANUAL_DISMISSED: '人工放弃'
}

export const AUDIT_ACTION = {
  LOGIN: '登录成功',
  LOGIN_FAILED: '登录失败',
  CHANGE_PASSWORD: '修改密码',
  VIEW_AGENT_TOKEN: '查看设备令牌',
  CREATE_ACCOUNT: '新增账号',
  UPDATE_ACCOUNT: '编辑账号',
  ACCOUNT_RISK_STATE: '变更账号状态',
  RISK_PAUSE_ACCOUNT: '风控暂停账号',
  DELETE_ACCOUNT: '删除账号',
  CREATE_INSTITUTION: '新增机构',
  UPDATE_INSTITUTION: '编辑机构',
  DELETE_INSTITUTION: '删除机构',
  CREATE_GROUP: '新增群',
  UPDATE_GROUP: '编辑群',
  ENABLE_GROUP: '启用群',
  DISABLE_GROUP: '停用群',
  VERIFY_GROUP: '验证群',
  VERIFY_GROUP_RESULT: '验证群结果',
  SAVE_LINKS: '保存群机构关系',
  SAVE_CONTACTS: '保存负责人',
  COPY_CONTACTS: '复制负责人',
  DELETE_GROUP: '删除群',
  CREATE_TEMPLATE: '新增文字模板',
  UPDATE_TEMPLATE: '编辑文字模板',
  SET_DEFAULT_TEMPLATE: '设为默认模板',
  DELETE_TEMPLATE: '删除文字模板',
  CREATE_DEVICE: '新增设备',
  UPDATE_DEVICE: '编辑设备',
  DELETE_DEVICE: '删除设备',
  PROBE_DEVICE: '测试设备连接',
  MIRROR_COMMAND: '镜像远程操作',
  CREATE_UI_PROFILE: '新增适配档',
  UPDATE_UI_PROFILE: '编辑适配档',
  DELETE_UI_PROFILE: '删除适配档',
  CREATE_PACING_PROFILE: '新增节奏档',
  UPDATE_PACING_PROFILE: '编辑节奏档',
  SET_DEFAULT_PACING_PROFILE: '设为默认节奏档',
  DELETE_PACING_PROFILE: '删除节奏档',
  CREATE_BATCH: '新建批次',
  IMPORT_MANIFEST: '导入清单',
  UPLOAD_FILE: '上传文件',
  SEAL_BATCH: '封存批次',
  SCHEDULE_BATCH: '设置定时发送',
  UNSCHEDULE_BATCH: '取消定时发送',
  PAUSE_CAMPAIGN: '暂停活动',
  RESUME_CAMPAIGN: '恢复活动',
  CANCEL_CAMPAIGN: '取消活动',
  FINISH_CAMPAIGN: '活动结束',
  VISIT_MANUAL_HOLD: '群访问转人工',
  MANUAL_RESOLVE: '人工裁决',
  RETRY_PUSH_FILE: '重试推送文件',
  CREATE_USER: '新增用户',
  UPDATE_USER: '编辑用户',
  RESET_PASSWORD: '重置密码',
  CREATE_NOTIFY_RECIPIENT: '新增收件人',
  UPDATE_NOTIFY_RECIPIENT: '编辑收件人',
  DELETE_NOTIFY_RECIPIENT: '删除收件人',
  NOTIFY_EMAIL_SENT: '发送通知邮件',
  NOTIFY_EMAIL_FAILED: '通知邮件失败',
  NOTIFY_EMAIL_SKIPPED: '跳过通知邮件'
}

export const AI_REPLY_JOB_STATE = {
  PENDING: { text: '待生成', type: 'info' },
  GENERATING: { text: '生成中', type: 'warning' },
  WAITING_REVIEW: { text: '待审核', type: 'warning' },
  READY: { text: '待发送', type: 'success' },
  DISPATCHED: { text: '已下发设备', type: 'info' },
  SEND_INTENT: { text: '发送中', type: 'warning' },
  SENT: { text: '已发送', type: 'success' },
  NO_ANSWER: { text: '无答案', type: 'info' },
  FAILED: { text: '失败', type: 'danger' },
  EXPIRED: { text: '已过期', type: 'info' },
  REJECTED: { text: '已拒绝', type: 'danger' },
  CANCELLED: { text: '已取消', type: 'info' },
  UNCERTAIN: { text: '结果不确定', type: 'danger' },
  MANUAL_HOLD: { text: '人工暂停', type: 'warning' }
}

export const AI_REPLY_MODE = {
  REVIEW: { text: '人工审核', type: 'warning' },
  AUTO: { text: '自动发送', type: 'success' }
}

/** 取某个状态码的中文名。页面里的状态文案统一从这份字典取，字典里没有就原样返回 */
export function label(map, code) {
  return (map[code] && map[code].text) || code
}

/** 取某个状态码的标签颜色，字典里没有就用灰色 */
export function tagType(map, code) {
  return (map[code] && map[code].type) || 'info'
}
