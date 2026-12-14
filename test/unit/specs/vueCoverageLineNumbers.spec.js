import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const rootDir = resolve(__dirname, '../../../')

// patches/ の @vue/vue3-jest へのパッチが外れても他のテストは通り、diff-cover が
// 誤った行番号を見るだけになるため、変換結果の行番号をここで検査する。
const source = `<template>
  <div />
</template>

<script>
export default {
  methods: {
    answer () {
      return 42
    }
  }
}
</script>
`

const expectedLine = source.split('\n').indexOf('      return 42') + 1

// @babel/core は ESM 専用で Jest のサンドボックスからは読めないため、素の Node で変換する。
const script = `
const { SourceMap } = require('node:module')
const { join } = require('node:path')
const transformer = require('@vue/vue3-jest')

const [rootDir, source] = process.argv.slice(1)
const filename = join(rootDir, 'src/components/LineNumberFixture.vue')
const { code, map } = transformer.process(source, filename, {
  config: { cwd: rootDir, rootDir },
  instrument: true,
})
new Function('require', 'exports', 'module', code)(require, {}, { exports: {} })

const generatedLine = code.split('\\n').findIndex((line) => line.trim() === 'return 42;')
const entry = new SourceMap(JSON.parse(map)).findEntry(generatedLine, code.split('\\n')[generatedLine].indexOf('return'))
process.stdout.write(JSON.stringify({
  coveredLines: Object.values(globalThis.__coverage__[filename].statementMap).map(({ start }) => start.line),
  sourceMapLine: entry.originalLine + 1,
}))
`

describe('.vue の行番号', () => {
  let result

  beforeAll(() => {
    result = JSON.parse(
      execFileSync(process.execPath, ['-e', script, rootDir, source], {
        cwd: rootDir,
        encoding: 'utf8',
      })
    )
  }, 30000)

  it('カバレッジの行番号がファイルの行番号と一致する', () => {
    expect(result.coveredLines).toEqual([expectedLine])
  })

  it('ソースマップの行番号がファイルの行番号と一致する', () => {
    expect(result.sourceMapLine).toBe(expectedLine)
  })
})
