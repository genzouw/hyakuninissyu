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

// 保存容量の不足などで書き込めなかった値は、ページを開いている間だけ memoryStorage から読む
export function readItem (key) {
  return memoryStorage.getItem(key) ?? getStorage().getItem(key)
}

// 記録は付加機能のため、書き込みに失敗してもゲームの進行は止めない
export function saveItem (key, value) {
  const storage = getStorage()
  try {
    storage.setItem(key, value)
    if (storage !== memoryStorage) memoryStorage.removeItem(key)
  } catch (e) {
    console.error('storage: failed to write localStorage key "' + key + '":', e)
    // ここで受けた例外は src/main.js の errorHandler に届かないため、直接 Sentry へ渡す
    window.Sentry?.captureException(e)
    memoryStorage.setItem(key, value)
  }
}
