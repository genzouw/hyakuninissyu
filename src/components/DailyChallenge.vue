<template>
  <div class="daily-challenge-container">
    <!-- クリア済みの画面を開いたまま日付が変わった場合 -->
    <div
      v-if="dateChanged"
      class="text-center"
    >
      <h2 class="mb-4">
        📅 あたらしいチャレンジがあります
      </h2>
      <button
        type="button"
        class="btn btn-lg btn-primary"
        @click="openTodaysChallenge"
      >
        今日のチャレンジをはじめる
      </button>
    </div>

    <!-- 既にクリア済みの場合 -->
    <div
      v-else-if="alreadyCompleted"
      class="row justify-content-center"
    >
      <div class="col-md-8">
        <div class="card bg-success text-white mb-4">
          <div class="card-body text-center">
            <h2 class="mb-3">
              🎉 今日のチャレンジクリア！
            </h2>
            <p class="lead">
              おめでとうございます！
            </p>
            <p class="mb-0">
              次のチャレンジは明日です。
            </p>
          </div>
        </div>

        <div class="card bg-info text-white">
          <div class="card-body text-center">
            <h3 class="mb-3">
              ⏰ 次のチャレンジまで
            </h3>
            <div class="countdown display-4">
              {{ countdown.hours }}:{{
                String(countdown.minutes).padStart(2, '0')
              }}:{{ String(countdown.seconds).padStart(2, '0') }}
            </div>
          </div>
        </div>

        <div class="text-center mt-4">
          <router-link
            to="/"
            class="btn btn-lg btn-primary"
          >
            トップへ戻る
          </router-link>
        </div>
      </div>
    </div>

    <!-- チャレンジ中 -->
    <div v-else>
      <!-- ヘッダー -->
      <div class="row mb-3">
        <div class="col-auto">
          <h2>📅 今日のチャレンジ</h2>
        </div>
        <div class="col-auto">
          <span class="badge text-bg-primary badge-lg">
            {{ currentQuestionIndex + 1 }} / 5
          </span>
        </div>
        <div class="col-auto">
          <span class="badge bg-success badge-lg">
            🔥 {{ currentStreak }}日連続
          </span>
        </div>
        <div class="col-auto">
          <button
            class="btn btn-sm"
            :class="{
              'btn-primary': enableSpeak,
              'btn-secondary': !enableSpeak,
            }"
            @click.prevent="clickSpeakToggle"
          >
            {{ enableSpeak ? '○' : '✕' }} よみあげ{{
              enableSpeak ? 'あり' : 'なし'
            }}
          </button>
        </div>
      </div>

      <!-- 問題表示 -->
      <div class="row justify-content-center">
        <div class="col-sm-10 cont main-container bg-secondary text-dark">
          <p>{{ questionData.question }}</p>
          <div class="row">
            <div
              v-for="(c, i) in questionData.choices"
              :key="c"
              class="col-sm-12"
            >
              <label
                class="option"
                :class="{
                  correct: !thinking && c === questionData.answer,
                  choiced: !thinking && c === choice,
                }"
                :for="'daily-choice-' + i"
              >
                <input
                  :id="'daily-choice-' + i"
                  v-model="choice"
                  type="radio"
                  :value="c"
                  :disabled="!thinking"
                  @change="clickAnswer"
                >
                <span>({{ i + 1 }}) {{ c }}</span>
              </label>
            </div>
          </div>
          <div class="row justify-content-center">
            <div class="col-sm-12">
              <button
                class="btn btn-lg btn-primary w-100"
                :disabled="thinking"
                @click="clickNext"
              >
                次へ
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- イラスト -->
      <div class="row justify-content-center">
        <div class="col-auto text-center">
          <img
            src="@/assets/hyakunin_issyu.png"
            class="img-fluid w-75 mx-auto d-block"
            width="800"
            height="798"
            alt=""
          >
        </div>
      </div>
    </div>

    <!-- サウンド -->
    <!-- 効果音のみで発話情報を含まないため、キャプション対象外 -->
    <!-- eslint-disable-next-line vuejs-accessibility/media-has-caption -->
    <audio
      ref="rightSoundDaily"
      preload="auto"
    >
      <source
        src="@/assets/right.mp3"
        type="audio/mp3"
      >
    </audio>
    <!-- 効果音のみで発話情報を含まないため、キャプション対象外 -->
    <!-- eslint-disable-next-line vuejs-accessibility/media-has-caption -->
    <audio
      ref="wrongSoundDaily"
      preload="auto"
    >
      <source
        src="@/assets/wrong.mp3"
        type="audio/mp3"
      >
    </audio>
  </div>
</template>

<script>
import _ from 'underscore'
import poems from '@/data/poems'
import {
  getTodayDateString,
  getTodaysChallengePoems,
  isTodaysChallengeCompleted,
  getCurrentStreak,
  updateStreak,
  markTodaysChallengeCompleted,
  getTimeUntilNextChallenge,
} from '@/utils/dailyChallenge'
import { useSpeech } from '@/composables/useSpeech'
import { playSound } from '@/utils/playSound'

export default {
  name: 'DailyChallenge',
  setup () {
    const { enableSpeak, toggleSpeak, speakText } = useSpeech()
    return { enableSpeak, toggleSpeak, speakText }
  },
  data () {
    return {
      alreadyCompleted: false,
      // クリア済みの画面を開いたまま日付が変わり、今日の分が未完了になった状態
      dateChanged: false,
      // 解答中に日付が変わっても、出題した日の分として記録する
      challengeDate: '',
      currentQuestionIndex: 0,
      score: 0,
      newlyCollectedCount: 0,
      questionData: {
        id: null,
        question: '',
        choices: [],
        answer: '',
        author: '',
      },
      choice: null,
      thinking: false,
      questionList: [],
      currentStreak: 0,
      countdown: {
        hours: 0,
        minutes: 0,
        seconds: 0,
      },
      countdownInterval: null,
    }
  },
  mounted () {
    this.openTodaysChallenge()
  },
  beforeUnmount () {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval)
    }
  },
  methods: {
    // ボタンを表示した後に別のタブで終えることがあるため、呼ばれるたびに完了済みかを確かめる
    openTodaysChallenge () {
      this.dateChanged = false
      this.alreadyCompleted = isTodaysChallengeCompleted()
      if (this.alreadyCompleted) {
        this.startCountdown()
        return
      }

      this.challengeDate = getTodayDateString()
      this.currentStreak = getCurrentStreak(this.challengeDate)

      // 今日のチャレンジ用の5首を取得
      const todaysPoems = getTodaysChallengePoems(poems, this.challengeDate)
      this.questionList = todaysPoems.map((poem) => ({
        ...poem,
        choices: [],
      }))

      // 選択肢を生成
      const allAnswers = poems.map((p) => p.answer)
      this.questionList.forEach((q) => {
        const dummies = _.shuffle(
          allAnswers.filter((a) => a !== q.answer)
        ).slice(0, 3)
        q.choices = _.shuffle([q.answer, ...dummies])
      })

      this.loadQuestion()
    },
    async clickAnswer () {
      this.thinking = false

      this.speakText(this.questionData.answer)

      // 正解したら
      if (this.questionData.answer === this.choice) {
        this.score++
        const rightSound = this.$refs.rightSoundDaily
        playSound(rightSound)

        // コレクション図鑑に追加（新規追加だった場合のみカウント）
        const poemId = this.questionData.id
        const isNew = await this.addToCollection(poemId)
        if (isNew) {
          this.newlyCollectedCount++
        }
      } else {
        const wrongSound = this.$refs.wrongSoundDaily
        playSound(wrongSound)
      }
    },
    clickNext () {
      this.currentQuestionIndex++

      if (this.currentQuestionIndex < 5) {
        this.loadQuestion()
      } else {
        // 全問終了
        const isSuccess = this.score === 5
        const previousStreak = this.currentStreak
        updateStreak(isSuccess, this.challengeDate)

        if (isSuccess) {
          markTodaysChallengeCompleted(this.challengeDate)
        }

        const newStreak = getCurrentStreak(this.challengeDate)
        this.$router.push({
          name: 'DailyChallengeResult',
          params: {
            score: this.score,
            streak: newStreak,
            previousStreak,
            newlyCollectedCount: this.newlyCollectedCount,
          },
        })
      }
    },
    loadQuestion () {
      this.questionData = this.questionList[this.currentQuestionIndex]
      this.choice = null
      this.thinking = true

      this.speakQuestionIfEnabled()
    },
    addToCollection (poemId) {
      return this.$store.dispatch('collection/addCollectedPoem', poemId)
    },
    startCountdown () {
      this.countdownInterval = setInterval(() => {
        this.updateCountdown()
      }, 1000)
      // 日付が変わっていればタイマーを止めるため、登録した後に呼ぶ
      this.updateCountdown()
    },
    updateCountdown () {
      // 読み上げが操作なしに始まらないよう、出題はボタンが押されてから始める
      if (!isTodaysChallengeCompleted()) {
        clearInterval(this.countdownInterval)
        this.dateChanged = true
        return
      }
      this.countdown = getTimeUntilNextChallenge()
    },
    clickSpeakToggle () {
      this.toggleSpeak()

      this.speakQuestionIfEnabled()
    },
    speakQuestionIfEnabled () {
      this.speakText(this.questionData.question)
    },
  },
}
</script>

<style scoped>
.daily-challenge-container {
  padding: 20px;
}

.main-container {
  padding: 30px;
  border-radius: 10px;
  margin-bottom: 20px;
}

.main-container p {
  font-size: 1.5rem;
  font-weight: bold;
  margin-bottom: 30px;
}

.option {
  display: block;
  padding: 15px;
  margin-bottom: 10px;
  border: 2px solid #ddd;
  border-radius: 5px;
  cursor: pointer;
  transition: all 0.3s;
  background: white;
}

.option:hover {
  background: #f8f9fa;
  border-color: #007bff;
}

.option input {
  margin-right: 10px;
}

.option.correct {
  background: #d4edda;
  border-color: #28a745;
  color: #155724;
}

.option.choiced {
  background: #f8d7da;
  border-color: #dc3545;
  color: #721c24;
}

.option.choiced::after {
  content: ' ×';
  font-weight: bold;
}

.option.correct.choiced {
  background: #d4edda;
  border-color: #28a745;
  color: #155724;
}

.option.correct.choiced::after {
  content: ' ○';
}

.badge-lg {
  font-size: 1.2rem;
  padding: 8px 15px;
}

.countdown {
  font-family: 'Courier New', monospace;
  font-weight: bold;
  margin: 20px 0;
}
</style>
