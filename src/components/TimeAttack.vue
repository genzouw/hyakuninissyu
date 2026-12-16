<template>
  <div>
    <div class="row mb-3">
      <div class="col-md-6">
        <div class="card bg-primary text-white">
          <div class="card-body text-center">
            <h2 class="h5 card-title">
              経過時間
            </h2>
            <p class="display-4 mb-2">
              {{ formattedTime }}
            </p>
          </div>
        </div>
      </div>
      <div class="col-md-6">
        <div class="card bg-success text-white">
          <div class="card-body text-center">
            <h2 class="h5 card-title">
              残り枚数
            </h2>
            <p class="display-4 mb-2">
              {{ remainingCards }}
            </p>
          </div>
        </div>
      </div>
    </div>

    <div class="row">
      <div class="col-auto">
        <h2>[だい{{ currentQuestionIndex + 1 }}もん]</h2>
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
              :for="'time-attack-choice-' + i"
            >
              <input
                :id="'time-attack-choice-' + i"
                v-model="choice"
                type="radio"
                :value="c"
                :disabled="!thinking"
                @change.prevent="clickAnswer"
              >
              <span>({{ i + 1 }}) {{ c }}</span>
            </label>
          </div>
        </div>
        <div class="row justify-content-center">
          <div class="col-sm-12">
            <button
              class="btn btn-lg btn-primary btn-block"
              :disabled="thinking"
              @click.prevent="clickNext"
            >
              次へ
            </button>
          </div>
        </div>
      </div>
    </div>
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
    <!-- 効果音のみで発話情報を含まないため、キャプション対象外 -->
    <!-- eslint-disable-next-line vuejs-accessibility/media-has-caption -->
    <audio
      id="right-sound"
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
      id="wrong-sound"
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
import { mapGetters, mapActions } from 'vuex'
import poems from '@/data/poems'
import { useSpeech } from '@/composables/useSpeech'
import { playSound } from '@/utils/playSound'

export default {
  setup () {
    const { enableSpeak, toggleSpeak, speakText } = useSpeech()
    return { enableSpeak, toggleSpeak, speakText }
  },
  data () {
    return {
      currentQuestionIndex: 0,
      score: 0,
      questionData: {
        id: null,
        question: '',
        choices: [],
        answer: '',
        author: ''
      },
      choice: null,
      thinking: false,
      questionList: []
    }
  },
  computed: {
    ...mapGetters('timeAttack', [
      'formattedTime',
      'elapsedTimeMs'
    ]),
    remainingCards () {
      return this.$store.state.timeAttack.remainingCards
    }
  },
  mounted () {
    // 全100首をシャッフルして使用
    this.questionList = _.shuffle(poems)

    // ゲーム開始
    // eslint-disable-next-line vue/no-undef-properties -- mapActions で定義済み。ルールは methods より前のフックの参照を未定義と判定する
    this.startGame()
    this.loadQuestion()
  },
  beforeUnmount () {
    // コンポーネント破棄時にタイマーを停止
    // eslint-disable-next-line vue/no-undef-properties -- mapActions で定義済み。ルールは methods より前のフックの参照を未定義と判定する
    this.stopGame()
  },
  methods: {
    ...mapActions('timeAttack', ['startGame', 'answerCard', 'stopGame']),
    clickAnswer () {
      this.thinking = false

      this.speakText(this.questionData.answer)

      // 正解したら
      if (this.questionData.answer === this.choice) {
        this.score++
        this.$store.dispatch(
          'collection/addCollectedPoem',
          this.questionData.id
        )

        const rightSound = document.getElementById('right-sound')
        playSound(rightSound)
      } else {
        const wrongSound = document.getElementById('wrong-sound')
        playSound(wrongSound)
      }

      // 枚数を減らす
      this.answerCard()
    },
    clickNext () {
      this.currentQuestionIndex++

      // 全100首クリアしたら結果画面へ
      if (this.currentQuestionIndex < this.questionList.length) {
        this.loadQuestion()
      } else {
        this.stopGame()
        this.$router.push(
          `/time-attack-result/${this.elapsedTimeMs}/${this.score}`
        )
      }
    },
    loadQuestion () {
      this.questionData = { ...this.questionList[this.currentQuestionIndex] }
      const dummyAnswers = this.questionList.reduce((acc, v) => {
        if (v.answer !== this.questionData.answer) {
          acc.push(v.answer)
        }
        return acc
      }, [])
      const dummies = _.shuffle(dummyAnswers)

      this.questionData.choices = [
        this.questionData.answer,
        dummies[0],
        dummies[1],
        dummies[2]
      ]
      this.questionData.choices = _.shuffle(this.questionData.choices)
      this.thinking = true
      this.choice = null

      this.speakQuestionIfEnabled()
    },
    clickSpeakToggle () {
      this.toggleSpeak()

      this.speakQuestionIfEnabled()
    },
    speakQuestionIfEnabled () {
      this.speakText(this.questionData.question)
    }
  }
}
</script>

<!-- Add "scoped" attribute to limit CSS to this component only -->
<style scoped>
.option {
  width: 95%;
  padding: 10px 0 10px 10px;
  background: #e2e2e2;
  margin: 10px 0 10px 10px;
  color: #000;
  border-radius: 20px;
  margin-bottom: 0.25em;
}

.choiced {
  background-color: pink;
}

.choiced::after {
  content: ' ×';
  color: red;
  font-weight: bold;
}

.correct {
  background-color: lightblue;
  color: darkblue;
}

.correct.choiced {
  background-color: lightgreen;
}

.correct.choiced::after {
  content: ' ○';
  color: blue;
  font-weight: bold;
}

.card {
  box-shadow: 0 2px 4px rgb(0 0 0 / 10%);
}

.display-4 {
  font-weight: bold;
}
</style>
