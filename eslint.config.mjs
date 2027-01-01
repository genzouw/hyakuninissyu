import neostandard from 'neostandard'
import pluginVue from 'eslint-plugin-vue'
import vueParser from 'vue-eslint-parser'
import globals from 'globals'
import pluginSecurity from 'eslint-plugin-security'
import pluginVueA11y from 'eslint-plugin-vuejs-accessibility'
import pluginRegexp from 'eslint-plugin-regexp'
import pluginJest from 'eslint-plugin-jest'
import pluginPlaywright from 'eslint-plugin-playwright'
import pluginVueScopedCss from 'eslint-plugin-vue-scoped-css'

// setItem() は保存容量の不足などで例外になり、後続の処理が止まる。
// getItem() では、書き込めずにメモリへ残した値を読めない
const rawStorageAccess = {
  selector: 'CallExpression[callee.property.name=/^(getItem|setItem)$/]',
  message: '書き込みの失敗に備えて、src/utils/storage.js の readItem()・saveItem() を使ってください。',
}

export default [
  {
    ignores: [
      'build/**',
      'config/**',
      'dist/**',
      '*.js',
      'test/unit/coverage/**',
    ],
  },

  // neostandard は files に指定しない限り .js / .cjs / .mjs / .jsx だけを検査するため、.vue を加える
  ...neostandard({ files: ['**/*.vue'] }),

  pluginSecurity.configs.recommended,
  pluginRegexp.configs['flat/recommended'],
  ...pluginVue.configs['flat/recommended'],
  ...pluginVueA11y.configs['flat/recommended'],
  ...pluginVueScopedCss.configs.recommended,

  {
    files: ['**/*.{js,vue}'],
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: 'module',
      parser: vueParser,
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      '@stylistic/generator-star-spacing': 'off',
      'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'off',
      complexity: ['error', { max: 10 }],
      'vue/multi-word-component-names': 'off',
      // このプロジェクトでは Bootstrap 形式の `<label for="x">` + `<Field id="x">` を
      // 兄弟要素として配置するフォームパターンを採用しており、label の子要素として
      // コントロールをネストしない。デフォルトの required（nesting かつ id）では
      // vee-validate の Field など静的解析できないカスタムコンポーネントに対して
      // 誤検知するため、id（for 属性の有無）のみを検証対象とする。
      'vuejs-accessibility/label-has-for': ['warn', { required: 'id' }],
      'vuejs-accessibility/click-events-have-key-events': 'warn',
      'vuejs-accessibility/no-static-element-interactions': 'warn',
      'vuejs-accessibility/media-has-caption': 'warn',
      // テンプレートと this から参照しているが、props・data・computed・methods・setup と
      // Vuex の map* ヘルパーのどこにも定義が無いプロパティを検出する（綴り誤り・削除漏れ）。
      // 下の vue/no-unused-properties と対になるルール。
      'vue/no-undef-properties': 'error',
      // テンプレートで使っているが import も components への登録も無いコンポーネントを検出する。
      // router-link と router-view は src/main.js の app.use(router) で全体登録されているため除外する。
      'vue/no-undef-components': ['error', { ignorePatterns: ['^router-(link|view)$'] }],
      // 同じクラス名を class と :class に重ねて書き、:class での付け外しが効かなくなる誤りを検出する。
      // ただし :class のオブジェクトで引用符の無いキー（{ correct: x }）は検出されない。
      // flat/recommended に含まれない Uncategorized のルールのため明示的に有効にする。
      'vue/no-duplicate-class-names': 'error',
      // 定義したまま template・スクリプトのどこからも参照されない props・data・computed・methods を検出する。
      // flat/recommended に含まれない Uncategorized のルールのため明示的に有効にする。
      'vue/no-unused-properties': ['error', {
        groups: ['props', 'data', 'computed', 'methods', 'setup'],
      }],
      // mounted や watch などのオプション名の綴り誤りを検出する。綴りを誤ると独自のオプションとして扱われ、Vue に呼ばれない。
      // 既知の名前との編集距離が 1 以内の名前だけが対象。意図した独自の名前が報告されたら custom に足す。
      // flat/recommended に含まれない Uncategorized のルールのため明示的に有効にする。
      'vue/no-potential-component-option-typo': ['error', { presets: ['vue', 'vue-router'] }],
    },
  },
  {
    files: ['src/**/*.vue'],
    rules: {
      // テンプレートのどの要素にも当たらない scoped CSS のセレクタを検出する。
      // クラス名の変更・綴り誤りで、スタイルが当たらなくなったまま気付かないのを防ぐ。
      'vue-scoped-css/no-unused-selector': 'error',
    },
  },
  {
    // App.vue の <style> は body や Bootstrap のクラスを上書きする全体スタイルで、scoped にできない
    files: ['src/App.vue'],
    rules: {
      'vue-scoped-css/enforce-style-type': 'off',
    },
  },
  {
    // 画面を離れた後も動き続けるタイマーと、play() の直接呼び出しを検出する。
    // タイマーは後始末の記述の有無だけを見る構文検査で、全タイマーを解除しているかまでは判定しない。
    // play() はメソッド名だけを見るため、音声以外のオブジェクトの play() も報告する。テンプレート内の式は対象外。
    files: ['src/**/*.vue'],
    rules: {
      'no-restricted-syntax': ['error',
        {
          selector: 'ExportDefaultDeclaration:not(:has(Property[key.name=/^(beforeUnmount|unmounted)$/])):not(:has(CallExpression[callee.name=/^on(BeforeUnmount|Unmounted|ScopeDispose)$/])) CallExpression[callee.name=/^(setTimeout|setInterval)$/]',
          message: 'タイマーを使うコンポーネントは beforeUnmount でタイマーを解除してください。',
        },
        {
          selector: 'ExpressionStatement > CallExpression[callee.name=/^(setTimeout|setInterval)$/]',
          message: 'タイマーの ID を変数に保存し、beforeUnmount で解除してください。',
        },
        {
          selector: 'CallExpression[callee.property.name="play"]',
          message: 'play() の Promise は拒否や未決着になります。src/utils/playSound.js の playSound() を使ってください。',
        },
        rawStorageAccess,
      ],
    },
  },
  {
    // 同じルールの設定は後のものが前のものを置き換えるため、.vue の分は上の no-restricted-syntax に足す。
    // persistence.js は差し替え可能な storage へ書き、writeToStorage() で例外を受けている
    files: ['src/**/*.js'],
    ignores: ['src/utils/storage.js', 'src/store/plugins/persistence.js'],
    rules: {
      'no-restricted-syntax': ['error', rawStorageAccess],
    },
  },
  {
    files: ['src/**/*.{js,vue}'],
    ignores: ['src/utils/storage.js'],
    rules: {
      'no-restricted-globals': ['error', {
        globals: [{
          name: 'localStorage',
          message: 'localStorage は参照しただけで例外になる環境があるため、src/utils/storage.js の readItem()・saveItem() を使ってください。',
        }],
        checkGlobalObject: true,
        globalObjects: ['global'],
      }],
    },
  },
  {
    files: ['test/unit/**/*.{js,vue}'],
    ...pluginJest.configs['flat/recommended'],
    languageOptions: {
      globals: {
        ...globals.jest,
      },
    },
  },
  {
    files: ['test/{e2e,visual}/**/*.{js,vue}'],
    ...pluginPlaywright.configs['flat/recommended'],
    rules: {
      ...pluginPlaywright.configs['flat/recommended'].rules,
      'playwright/prefer-hooks-on-top': 'off',
      'playwright/no-conditional-in-test': 'off',
      'playwright/no-conditional-expect': 'off',
    }
  }
]
