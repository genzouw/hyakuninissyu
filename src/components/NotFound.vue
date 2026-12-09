<template>
  <div class="text-center">
    <h1 class="h4 mb-3">
      ページがみつかりませんでした
    </h1>
    <p>アドレスがまちがっているか、ページがなくなりました。</p>
    <router-link
      to="/"
      class="btn btn-primary"
    >
      トップへもどる
    </router-link>
  </div>
</template>

<script>
// App.vue と同じく、@vue/vue3-jest の変数名の衝突を避けるため名前空間 import にする
import * as unhead from '@unhead/vue'

export default {
  name: 'NotFound',
  setup () {
    // 本番は存在しない URL にも 200 で index.html を返すため、検索エンジンに登録させない
    unhead.useHead({
      meta: [{ name: 'robots', content: 'noindex' }],
    })
  },
}
</script>
