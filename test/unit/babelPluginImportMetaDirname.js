/**
 * `import.meta.dirname` を CommonJS の `__dirname` へ置き換える Babel プラグイン。
 *
 * Babel の CommonJS 変換は `import.meta` を書き換えないため、ESM 専用の
 * 依存パッケージが参照していると jest で構文エラーになる。
 * 他の `import.meta` の参照は置き換えず、エラーのまま残す。
 */
module.exports = ({ types: t }) => ({
  visitor: {
    MemberExpression (path) {
      const { object, property, computed } = path.node
      if (
        !computed &&
        t.isMetaProperty(object) &&
        object.meta.name === 'import' &&
        property.name === 'dirname'
      ) {
        path.replaceWith(t.identifier('__dirname'))
      }
    },
  },
})
