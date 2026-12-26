const uidOf = (message) => message?.message_uid || ''
const keyOf = (message) => [
  message?.direction || '', message?.sender || '', message?.type || '',
  message?.text || message?.file_name || '',
].join('|')

function sequenceOverlap(current, incoming, older, uidOnly = false) {
  const matches = (left, right) => uidOnly
    ? Boolean(uidOf(left)) && uidOf(left) === uidOf(right)
    : keyOf(left) === keyOf(right)
  let best = null
  for (let currentIndex = 0; currentIndex < current.length; currentIndex += 1) {
    for (let incomingIndex = 0; incomingIndex < incoming.length; incomingIndex += 1) {
      if (!matches(current[currentIndex], incoming[incomingIndex])) continue
      let length = 1
      while (currentIndex + length < current.length && incomingIndex + length < incoming.length
        && matches(current[currentIndex + length], incoming[incomingIndex + length])) {
        length += 1
      }
      const preferred = best && (older
        ? currentIndex < best.currentIndex
          || (currentIndex === best.currentIndex && incomingIndex > best.incomingIndex)
        : currentIndex > best.currentIndex
          || (currentIndex === best.currentIndex && incomingIndex > best.incomingIndex))
      if (!best || length > best.length || (length === best.length && preferred)) {
        best = { currentIndex, incomingIndex, length }
      }
    }
  }
  return best
}

export function mergeMessages(current, incoming, older) {
  if (!current.length) return incoming
  const currentUids = new Set(current.map(uidOf).filter(Boolean))
  if (!older) {
    const newUidIndex = incoming.findIndex((message) => uidOf(message) && !currentUids.has(uidOf(message)))
    if (newUidIndex >= 0) {
      const overlap = incoming.slice(0, newUidIndex)
      const merged = overlap.length ? mergeMessages(current, overlap, false) : current
      return [...merged, ...incoming.slice(newUidIndex)]
    }
  }

  const overlap = sequenceOverlap(current, incoming, older, true)
    || sequenceOverlap(current, incoming, older)
  if (!overlap) return older ? [...incoming, ...current] : incoming
  return [
    ...current.slice(0, overlap.currentIndex),
    ...incoming,
    ...current.slice(overlap.currentIndex + overlap.length),
  ]
}
