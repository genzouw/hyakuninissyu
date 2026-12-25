import { mount } from '@vue/test-utils'
import { createHead } from '@unhead/vue/client'
import { createBootstrap } from 'bootstrap-vue-next'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/App'

function mountApp () {
  const component = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component },
      { path: '/collection', component, meta: { title: 'コレクション図鑑' } },
    ],
  })
  const wrapper = mount(App, {
    global: {
      plugins: [createBootstrap(), createHead(), router],
      stubs: {
        'router-link': true,
        'router-view': true,
      },
    },
  })
  return { router, wrapper }
}

// Unhead は document.title への反映を setTimeout で遅らせる
const waitForHead = () => new Promise((resolve) => setTimeout(resolve, 20))

describe('App.vue', () => {
  it('renders navbar without unresolved component warnings', () => {
    const { wrapper } = mountApp()

    expect(wrapper.find('nav.navbar').exists()).toBe(true)
    wrapper.unmount()
  })

  it('ルートの meta.title をページのタイトルに反映する', async () => {
    const { router, wrapper } = mountApp()

    await router.push('/collection')
    await waitForHead()
    expect(document.title).toBe('コレクション図鑑 | ひゃくにんいっしゅをおぼえよう')

    await router.push('/')
    await waitForHead()
    expect(document.title).toBe('ひゃくにんいっしゅをおぼえよう')
    wrapper.unmount()
  })
})
