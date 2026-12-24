// localStorage との同期を担う Vuex プラグイン。
// paths で渡したドット区切り state パスを localStorage の key に対応付け、
// hydration（起動時読み込み）、mutation 後の永続化、別のタブの変更の取り込みを一括で扱う。
//
// 制約:
//   - パスは必ず `<moduleName>.<stateKey>` の 2 階層形式で指定する必要があります。
//     ルート state（例: 'countOfQuestions'）や 3 階層以上のパス（例: 'a.b.c'）には対応していません。
//
// 使用例:
//   createPersistencePlugin([
//     { path: 'collection.collectedPoemIds', key: 'collectedPoemIds', default: [] }
//   ])
//
// `sanitize(value)` を指定すると、読み込んだ値を検証・正規化する。
// undefined を返した値は削除して default を使い、値が変わった場合は正規化後の値で上書きする。
//
// オプション `options.storage` を渡すとテスト時に独自ストレージを注入できる。

import { getStorage } from '../../utils/storage'

function getByPath (obj, path) {
  // eslint-disable-next-line security/detect-object-injection
  return path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj)
}

function setByPath (obj, path, value) {
  const segments = path.split('.')
  const last = segments.pop()
  // eslint-disable-next-line security/detect-object-injection
  const parent = segments.reduce((acc, key) => (acc == null ? acc : acc[key]), obj)
  // eslint-disable-next-line security/detect-object-injection
  if (parent != null) parent[last] = value
}

function removeFromStorage (storage, key) {
  if (typeof storage.removeItem === 'function') storage.removeItem(key)
}

function readFromStorage (storage, { key, default: fallback, sanitize }) {
  try {
    const raw = storage.getItem(key)
    if (raw == null) return fallback
    const parsed = JSON.parse(raw)
    if (!sanitize) return parsed
    const value = sanitize(parsed)
    if (value === undefined) {
      console.error('persistence: invalid value in localStorage key "' + key + '"')
      removeFromStorage(storage, key)
      return fallback
    }
    const serialized = JSON.stringify(value)
    if (serialized !== JSON.stringify(parsed)) writeToStorage(storage, key, serialized)
    return value
  } catch (e) {
    console.error('persistence: failed to parse localStorage key "' + key + '":', e)
    removeFromStorage(storage, key)
    return fallback
  }
}

function writeToStorage (storage, key, serialized) {
  try {
    storage.setItem(key, serialized)
  } catch (e) {
    console.error('persistence: failed to write localStorage key "' + key + '":', e)
  }
}

export default function createPersistencePlugin (paths, options) {
  const opts = options || {}
  return function plugin (store) {
    const storage = opts.storage || getStorage()

    // storage と最後に揃えた値の JSON。同じ値の書き込みを省くために使う
    const lastSerialized = {}

    // storage の値を state へ取り込む。replaceState で反映するため、各モジュールに HYDRATE mutation は要らない。
    // 取り込まないモジュールは同じオブジェクトのまま引き継ぐ。
    // 保存に失敗した値は state にしか残らないため、別のタブの通知を取り込むと失われる。
    // 未保存分を合成すると clear() の扱いが複雑になるため、許容している。
    const load = (entries) => {
      const next = { ...store.state }
      entries.forEach(entry => {
        const serialized = JSON.stringify(readFromStorage(storage, entry))
        const [moduleName] = entry.path.split('.')
        // eslint-disable-next-line security/detect-object-injection
        next[moduleName] = { ...next[moduleName] }
        // default の配列が state と共有されて書き換わらないよう、複製した値を入れる
        // default を省略した entry は保存値が無いと undefined になり、JSON.parse できない
        setByPath(next, entry.path, serialized === undefined ? undefined : JSON.parse(serialized))
        lastSerialized[entry.key] = serialized
      })
      store.replaceState(next)
    }

    // hydration: 起動時の読み込み
    load(paths)

    // 別のタブが保存した値を取り込む。取り込まないと、次の保存で別のタブの記録を古い値で上書きする。
    // storage イベントは書き込んだタブ自身には届かない。clear() のときは key が null になる。
    window.addEventListener('storage', (event) => {
      if (event.storageArea !== storage) return
      const changed = paths.filter(entry => event.key === null || event.key === entry.key)
      if (changed.length > 0) load(changed)
    })

    // 永続化: 値が前回と同一の場合は書き込みをスキップしてオーバーヘッドを減らす
    store.subscribe((mutation, state) => {
      paths.forEach(entry => {
        const value = getByPath(state, entry.path)
        if (value === undefined) return
        let serialized
        try {
          serialized = JSON.stringify(value)
        } catch (e) {
          console.error('persistence: failed to serialize key "' + entry.key + '":', e)
          return
        }
        if (lastSerialized[entry.key] === serialized) return
        lastSerialized[entry.key] = serialized
        writeToStorage(storage, entry.key, serialized)
      })
    })
  }
}
