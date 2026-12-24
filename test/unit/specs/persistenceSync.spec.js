import { createStore } from 'vuex'
import createPersistencePlugin from '@/store/plugins/persistence'

const createTestStore = () => createStore({
  strict: true,
  modules: {
    collection: {
      namespaced: true,
      state: () => ({ ids: [] }),
      mutations: { ADD (state, id) { state.ids.push(id) } },
    },
    other: {
      namespaced: true,
      state: () => ({ count: 0 }),
      mutations: { INCREMENT (state) { state.count++ } },
    },
  },
  plugins: [createPersistencePlugin([{ path: 'collection.ids', key: 'ids', default: [] }])],
})

const notify = (key, storageArea = window.localStorage) =>
  window.dispatchEvent(new StorageEvent('storage', { key, storageArea }))

describe('別のタブの変更の取り込み', () => {
  beforeEach(() => window.localStorage.clear())

  it('別のタブが保存した値を残したまま、次の値を保存する', () => {
    const store = createTestStore()
    window.localStorage.setItem('ids', '[1]')
    notify('ids')
    store.commit('collection/ADD', 2)
    expect(JSON.parse(window.localStorage.getItem('ids'))).toEqual([1, 2])
  })

  it('取り込みの対象外のモジュールは、同じ state を引き継ぐ', () => {
    const store = createTestStore()
    store.commit('other/INCREMENT')
    const before = store.state.other
    window.localStorage.setItem('ids', '[1]')
    notify('ids')
    expect(store.state.other).toBe(before)
    expect(store.state.collection.ids).toEqual([1])
  })

  it('値が変わらない mutation では書き戻さない', () => {
    window.localStorage.setItem('ids', '[1]')
    const store = createTestStore()
    // 別のタブが保存し、storage イベントがまだ届いていない状態
    window.localStorage.setItem('ids', '[1,2]')
    store.commit('other/INCREMENT')
    expect(window.localStorage.getItem('ids')).toBe('[1,2]')
  })

  it('clear() の通知では既定値に戻し、その後の保存を省かない', () => {
    const store = createTestStore()
    store.commit('collection/ADD', 1)
    window.localStorage.clear()
    notify(null)
    expect(store.state.collection.ids).toEqual([])

    // 消える前と同じ値でも、もう一度保存する
    store.commit('collection/ADD', 1)
    expect(window.localStorage.getItem('ids')).toBe('[1]')
  })

  it('default が無い entry は、保存値が無ければ undefined で初期化する', () => {
    const store = createStore({
      modules: { collection: { namespaced: true, state: () => ({ ids: [] }) } },
      plugins: [createPersistencePlugin([{ path: 'collection.ids', key: 'ids' }])],
    })
    expect(store.state.collection.ids).toBeUndefined()
  })

  it('関係のないキーと別のストレージの通知では state を変えない', () => {
    const store = createTestStore()
    window.localStorage.setItem('ids', '[1]')
    notify('other')
    notify('ids', window.sessionStorage)
    expect(store.state.collection.ids).toEqual([])
  })
})
