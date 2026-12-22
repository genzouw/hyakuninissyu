// バッジの解除条件（condition.type）ごとの判定。
// ここに無い種類のバッジは獲得できないため、src/data/badges.js へ定義を足すときは判定も追加する。
export const badgeJudges = {
  collection: (condition, { collectedCount }) => collectedCount >= condition.count,
  badge_count: (condition, { unlockedCount }) => unlockedCount >= condition.count,
}
