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
// 問題数の範囲（1〜100）は Top.vue の validateCount と、難易度は AIBattle.vue の選択肢と揃える。
// どちらかを変えるときは、ここの正規表現も変える
const router = createRouter({
  history: createWebHistory(),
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
    },
    {
      path: '/gameSet/:countOfQuestions([1-9]\\d?|100)/:score(\\d{1,2}|100)',
      name: 'GameSet',
      component: GameSet,
    },
    {
      path: '/time-attack',
      name: 'TimeAttack',
      component: TimeAttack,
    },
    {
      path: '/time-attack-result/:timeMs(\\d+)/:score(\\d{1,2}|100)',
      name: 'TimeAttackResult',
      component: TimeAttackResult,
    },
    {
      path: '/ai-battle',
      name: 'AIBattle',
      component: AIBattle,
    },
    {
      path: '/ai-battle-result/:playerScore(\\d+)/:aiScore(\\d+)/:totalQuestions([1-9]\\d*)/:difficulty(easy|normal|hard)',
      name: 'AIBattleResult',
      component: AIBattleResult,
      // 既定では大文字・小文字を区別せず、HARD などの未知の難易度も一致するため
      sensitive: true,
    },
    {
      path: '/badges',
      name: 'Badges',
      component: Badges,
    },
    {
      path: '/collection',
      name: 'Collection',
      component: Collection,
    },
    {
      path: '/daily-challenge',
      name: 'DailyChallenge',
      component: DailyChallenge,
    },
    {
      path: '/daily-challenge-result/:score([0-5])/:streak(\\d+)/:previousStreak(\\d+)/:newlyCollectedCount([0-5])?',
      name: 'DailyChallengeResult',
      component: DailyChallengeResult,
    },
    // 上のどれにも一致しない URL を受けるため、末尾に置く
    {
      path: '/:pathMatch(.*)*',
      name: 'NotFound',
      component: NotFound,
    },
  ],
})

export default router
