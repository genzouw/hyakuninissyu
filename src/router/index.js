import { createRouter, createWebHistory } from 'vue-router'
import Top from '@/components/Top'
import Playing from '@/components/Playing'
import GameSet from '@/components/GameSet'
import TimeAttack from '@/components/TimeAttack'
import TimeAttackResult from '@/components/TimeAttackResult'
import AIBattle from '@/components/AIBattle'
import AIBattleResult from '@/components/AIBattleResult'
import Badges from '@/components/Badges'
import Collection from '@/components/Collection'
import DailyChallenge from '@/components/DailyChallenge'
import DailyChallengeResult from '@/components/DailyChallengeResult'
import NotFound from '@/components/NotFound'

// パラメータの正規表現に合わない URL は NotFound ルートが受ける。
// 次の値を変えるときは、ここの正規表現も変える。
// - 問題数の範囲（1〜100）: Top.vue の validateCount
// - score の上限（100）: 歌の総数
// - 難易度: AIBattle.vue の選択肢（表示ラベルは AIBattleResult.vue の difficultyMap）
// - daily-challenge-result の [0-5]: DailyChallenge.vue の 1 日の問題数
const router = createRouter({
  history: createWebHistory(),
  // 戻る・進むでは元の位置を、それ以外の画面遷移では先頭を表示する。
  // Bootstrap が :root に scroll-behavior: smooth を指定しているため、instant を明示して遷移時のアニメーションを止める
  scrollBehavior: (to, from, savedPosition) => ({ ...(savedPosition ?? { left: 0, top: 0 }), behavior: 'instant' }),
  routes: [
    {
      path: '/',
      name: 'top',
      component: Top,
    },
    {
      path: '/playing/:countOfQuestions([1-9]\\d?|100)',
      name: 'Playing',
      component: Playing,
      meta: { title: '通常モード' },
    },
    {
      path: '/gameSet/:countOfQuestions([1-9]\\d?|100)/:score(\\d{1,2}|100)',
      name: 'GameSet',
      component: GameSet,
      meta: { title: '通常モードの結果' },
    },
    {
      path: '/time-attack',
      name: 'TimeAttack',
      component: TimeAttack,
      meta: { title: 'タイムアタック' },
    },
    {
      path: '/time-attack-result/:timeMs(\\d+)/:score(\\d{1,2}|100)',
      name: 'TimeAttackResult',
      component: TimeAttackResult,
      meta: { title: 'タイムアタックの結果' },
    },
    {
      path: '/ai-battle',
      name: 'AIBattle',
      component: AIBattle,
      meta: { title: 'AI対戦' },
    },
    {
      path: '/ai-battle-result/:playerScore(\\d+)/:aiScore(\\d+)/:totalQuestions([1-9]\\d*)/:difficulty(easy|normal|hard)',
      name: 'AIBattleResult',
      component: AIBattleResult,
      meta: { title: 'AI対戦の結果' },
      // 既定では大文字・小文字を区別せず、HARD などの未知の難易度も一致するため
      sensitive: true,
    },
    {
      path: '/badges',
      name: 'Badges',
      component: Badges,
      meta: { title: 'バッジコレクション' },
    },
    {
      path: '/collection',
      name: 'Collection',
      component: Collection,
      meta: { title: 'コレクション図鑑' },
    },
    {
      path: '/daily-challenge',
      name: 'DailyChallenge',
      component: DailyChallenge,
      meta: { title: 'デイリーチャレンジ' },
    },
    {
      path: '/daily-challenge-result/:score([0-5])/:streak(\\d+)/:previousStreak(\\d+)/:newlyCollectedCount([0-5])?',
      name: 'DailyChallengeResult',
      component: DailyChallengeResult,
      meta: { title: 'デイリーチャレンジの結果' },
    },
    // 上のどれにも一致しない URL を受けるため、末尾に置く
    {
      path: '/:pathMatch(.*)*',
      name: 'NotFound',
      component: NotFound,
      meta: { title: 'ページがみつかりませんでした' },
    },
  ],
})

export default router
