import { createStore } from 'vuex'
import timeAttack from './modules/timeAttack'
import collection from './modules/collection'
import createPersistencePlugin from './plugins/persistence'
import poems from '../data/poems'
import { sanitizeIds } from '../utils/sanitizeIds'

const poemIds = new Set(poems.map(poem => poem.id))

const persistencePlugin = createPersistencePlugin([
  {
    path: 'collection.collectedPoemIds',
    key: 'collectedPoemIds',
    default: [],
    sanitize: value => sanitizeIds(value, poemIds),
  },
])

export default createStore({
  // mutation ハンドラーの外での state の書き換えをエラーにする。
  // state を深く監視するため、本番ビルドでは無効にする。
  strict: process.env.NODE_ENV !== 'production',
  state: {
    countOfQuestions: 10,
  },
  mutations: {
    updateCountOfQuestions (state, payload) {
      state.countOfQuestions = payload
    },
  },
  modules: {
    timeAttack,
    collection,
  },
  plugins: [persistencePlugin],
})
