/**
 * 部门树构建、搜索过滤、表格导轨扁平化与父级选项工具
 */

function compareDepts(a, b) {
  const orderDiff = (a.order_num ?? 0) - (b.order_num ?? 0)
  if (orderDiff !== 0) return orderDiff
  return (a.dept_id ?? 0) - (b.dept_id ?? 0)
}

export function buildDeptTree(flatList = []) {
  const nodes = flatList.map((item) => ({
    ...item,
    dept_id: Number(item.dept_id),
    parent_id: Number(item.parent_id ?? 0),
    order_num: Number(item.order_num ?? 0),
    user_count: Number(item.user_count ?? 0),
    group_count: Number(item.group_count ?? 0),
    leader: item.leader || '',
    status: String(item.status ?? '0'),
    children: []
  }))

  const byId = new Map(nodes.map((node) => [node.dept_id, node]))
  const roots = []

  for (const node of nodes) {
    const parent = node.parent_id !== node.dept_id ? byId.get(node.parent_id) : null
    if (parent) parent.children.push(node)
    else roots.push(node)
  }

  let maxDepth = 0
  const visited = new Set()

  function enrich(list, level) {
    list.sort(compareDepts)
    for (const node of list) {
      if (visited.has(node.dept_id)) continue
      visited.add(node.dept_id)
      if (level > maxDepth) maxDepth = level
      node.level = level

      enrich(node.children, level + 1)

      let descendantCount = 0
      let totalUserCount = node.user_count
      let totalGroupCount = node.group_count
      for (const child of node.children) {
        descendantCount += 1 + (child.descendantCount || 0)
        totalUserCount += child.totalUserCount || 0
        totalGroupCount += child.totalGroupCount || 0
      }

      node.directChildCount = node.children.length
      node.descendantCount = descendantCount
      node.totalUserCount = totalUserCount
      node.totalGroupCount = totalGroupCount
    }
  }

  enrich(roots, 1)

  return {
    roots,
    byId,
    totalCount: nodes.length,
    maxDepth
  }
}

export function filterDeptTree(roots, keyword = '') {
  const q = keyword.trim().toLowerCase()
  const hasFilter = Boolean(q)
  const expandIds = new Set()

  function walk(list) {
    const result = []
    for (const node of list) {
      const filteredChildren = walk(node.children || [])
      const selfHit =
        !q ||
        String(node.dept_name || '').toLowerCase().includes(q) ||
        String(node.leader || '').toLowerCase().includes(q) ||
        String(node.dept_id).includes(q)

      if (!hasFilter || selfHit || filteredChildren.length > 0) {
        if (filteredChildren.length > 0 && hasFilter) expandIds.add(node.dept_id)
        result.push({
          ...node,
          children: filteredChildren,
          _matched: selfHit,
          _isFilterActive: hasFilter
        })
      }
    }
    return result
  }

  return {
    roots: walk(roots),
    expandIds,
    hasFilter
  }
}

export function flattenVisibleTree(roots, expandedSet) {
  const rows = []

  function walk(list, ancestorGuides) {
    const len = list.length
    for (let i = 0; i < len; i += 1) {
      const node = list[i]
      const isLast = i === len - 1
      const hasChildren = Boolean(node.children && node.children.length > 0)
      const isExpanded = hasChildren && expandedSet.has(node.dept_id)

      rows.push({
        ...node,
        ancestorGuides,
        isLast,
        hasChildren,
        isExpanded
      })

      if (isExpanded) {
        const nextGuides = node.level >= 2 ? [...ancestorGuides, !isLast] : ancestorGuides
        walk(node.children, nextGuides)
      }
    }
  }

  walk(roots, [])
  return rows
}

export function collectSubtreeIds(node) {
  const ids = new Set()
  if (!node) return ids
  function walk(curr) {
    ids.add(curr.dept_id)
    for (const child of curr.children || []) walk(child)
  }
  walk(node)
  return ids
}

export function buildParentSelectTree(roots, disabledIds = new Set()) {
  function mapNodes(list) {
    return list.map((node) => ({
      value: node.dept_id,
      label: node.dept_name,
      disabled: disabledIds.has(node.dept_id),
      children: mapNodes(node.children || [])
    }))
  }

  return [
    { value: 0, label: '无（根部门）', disabled: false },
    ...mapNodes(roots)
  ]
}

export function highlightSegments(text, keyword) {
  const source = String(text ?? '')
  const q = (keyword || '').trim()
  if (!q) return [{ text: source, hit: false }]

  const lowerSource = source.toLowerCase()
  const lowerQ = q.toLowerCase()
  const segments = []
  let cursor = 0

  while (cursor < source.length) {
    const idx = lowerSource.indexOf(lowerQ, cursor)
    if (idx === -1) {
      segments.push({ text: source.slice(cursor), hit: false })
      break
    }
    if (idx > cursor) segments.push({ text: source.slice(cursor, idx), hit: false })
    segments.push({ text: source.slice(idx, idx + q.length), hit: true })
    cursor = idx + q.length
  }

  return segments.length > 0 ? segments : [{ text: source, hit: false }]
}
