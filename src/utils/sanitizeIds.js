// 保存値の ID の配列を、実在する ID だけの重複の無い配列にする。
// 配列でない値は直しようがないため undefined を返し、呼び出し側で破棄させる。
export function sanitizeIds (value, knownIds) {
  if (!Array.isArray(value)) return undefined
  return [...new Set(value)].filter(id => knownIds.has(id))
}
