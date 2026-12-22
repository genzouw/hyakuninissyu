/**
 * デイリーチャレンジのユーティリティ関数
 */

import { getStorage } from './storage'

/**
 * Dateオブジェクトを YYYY-MM-DD 形式の文字列に変換
 * @param {Date} date - 変換する日付オブジェクト
 * @returns {string} YYYY-MM-DD形式の日付文字列
 */
function dateToYMD (date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 今日の日付文字列を取得（YYYY-MM-DD形式）
 * @returns {string} 今日の日付
 */
export function getTodayDateString () {
  return dateToYMD(new Date())
}

/**
 * 日付文字列からシード値を生成
 * @param {string} dateString - YYYY-MM-DD形式の日付文字列
 * @returns {number} シード値
 */
export function generateSeedFromDate (dateString) {
  let hash = 0
  for (let i = 0; i < dateString.length; i++) {
    const char = dateString.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return Math.abs(hash)
}

/**
 * シード値を使った疑似乱数生成器
 * @param {number} seed - シード値
 * @returns {Function} 0以上1未満の乱数を返す関数
 */
export function createSeededRandom (seed) {
  let state = seed
  return function () {
    state = (state * 9301 + 49297) % 233280
    return state / 233280
  }
}

/**
 * 指定した日のデイリーチャレンジ用の5首を選出
 * @param {Array} allPoems - 全100首の歌配列
 * @param {string} challengeDate - 出題日（YYYY-MM-DD形式）
 * @returns {Array} 選出された5首の配列
 */
export function getTodaysChallengePoems (allPoems, challengeDate) {
  const seed = generateSeedFromDate(challengeDate)
  const random = createSeededRandom(seed)

  // Fisher-Yates シャッフルで5首を選出
  const poemsCopy = [...allPoems]
  const selectedPoems = []

  for (let i = 0; i < 5 && poemsCopy.length > 0; i++) {
    const randomIndex = Math.floor(random() * poemsCopy.length)
    // eslint-disable-next-line security/detect-object-injection
    selectedPoems.push(poemsCopy[randomIndex])
    poemsCopy.splice(randomIndex, 1)
  }

  return selectedPoems
}

/**
 * 今日のチャレンジが完了しているかチェック
 * @returns {boolean} 完了していればtrue
 */
export function isTodaysChallengeCompleted () {
  const todayString = getTodayDateString()
  const lastCompletedDate = getStorage().getItem('dailyChallengeLastCompleted')
  return lastCompletedDate === todayString
}

/**
 * 出題日以降の分を完了済みかチェック（別のタブで先に終えた場合など）
 * 不正な値や、端末の時計が進んでいたときの未来の日付は、完了済みとして扱わない
 * @param {string} challengeDate - 出題日（YYYY-MM-DD形式）
 * @returns {boolean} 完了していればtrue
 */
function isCompletedSince (challengeDate) {
  const lastCompletedDate = getStorage().getItem('dailyChallengeLastCompleted')
  return lastCompletedDate >= challengeDate && lastCompletedDate <= getTodayDateString()
}

/**
 * 指定した日のチャレンジ完了をマーク
 * @param {string} challengeDate - 出題日（YYYY-MM-DD形式）
 */
export function markTodaysChallengeCompleted (challengeDate) {
  // 完了日を過去へ戻さない
  if (isCompletedSince(challengeDate)) return
  getStorage().setItem('dailyChallengeLastCompleted', challengeDate)
}

/**
 * 現在のストリークを取得
 * @returns {number} ストリーク日数（保存値が非負の整数として読めなければ 0）
 */
export function getCurrentStreak () {
  const streak = parseInt(getStorage().getItem('dailyChallengeStreak'), 10)
  // NaN や負の値は、結果 URL が受け付けず 404 画面になるため 0 にする
  return Number.isSafeInteger(streak) && streak >= 0 ? streak : 0
}

/**
 * ストリークを更新
 * @param {boolean} isSuccess - チャレンジが成功したか
 * @param {string} challengeDate - 出題日（YYYY-MM-DD形式）
 */
export function updateStreak (isSuccess, challengeDate) {
  const lastCompletedDate = getStorage().getItem('dailyChallengeLastCompleted')
  const currentStreak = getCurrentStreak()

  if (!isSuccess) {
    // 失敗したらストリークリセット
    getStorage().setItem('dailyChallengeStreak', '0')
    return
  }

  // 出題日の前日を計算
  const [year, month, day] = challengeDate.split('-').map(Number)
  const previousDateString = dateToYMD(new Date(year, month - 1, day - 1))

  if (lastCompletedDate === previousDateString) {
    // 連続達成
    getStorage().setItem('dailyChallengeStreak', String(currentStreak + 1))
  } else if (isCompletedSince(challengeDate)) {
    // 出題日以降の分を既に完了済み（ストリークは変更なし）
  } else {
    // 連続ではない（新規スタート）
    getStorage().setItem('dailyChallengeStreak', '1')
  }
}

/**
 * 次のチャレンジまでの残り時間を取得
 * @returns {Object} { hours, minutes, seconds }
 */
export function getTimeUntilNextChallenge () {
  const now = new Date()
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(0, 0, 0, 0)

  const diff = tomorrow - now
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
  const seconds = Math.floor((diff % (1000 * 60)) / 1000)

  return { hours, minutes, seconds }
}
