// localStorage が使えない環境では、ページを開いている間だけ値を保持する
function createMemoryStorage () {
  const items = new Map()
  return {
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => { items.set(key, String(value)) },
    removeItem: (key) => { items.delete(key) },
  }
}

const memoryStorage = createMemoryStorage()

// Cookie の保存を拒否したブラウザでは、localStorage を参照しただけで SecurityError になる。
// typeof による判定でも例外になるため、try/catch で囲む。
export function getStorage () {
  try {
    return window.localStorage || memoryStorage
  } catch {
    return memoryStorage
  }
}
