// バッジデータ
// badge_count のバッジは、他のバッジを判定した後に数えるため末尾に置く
export const badges = [
  {
    id: 'beginner',
    name: '初心者',
    description: '5首の歌をおぼえた',
    icon: '🌱',
    condition: { type: 'collection', count: 5 },
    rarity: 'common'
  },
  {
    id: 'learner',
    name: '学習者',
    description: '10首の歌をおぼえた',
    icon: '📖',
    condition: { type: 'collection', count: 10 },
    rarity: 'common'
  },
  {
    id: 'enthusiast',
    name: '百人一首ファン',
    description: '25首の歌をおぼえた',
    icon: '⭐',
    condition: { type: 'collection', count: 25 },
    rarity: 'uncommon'
  },
  {
    id: 'apprentice',
    name: '歌人見習い',
    description: '50首の歌をおぼえた',
    icon: '🎭',
    condition: { type: 'collection', count: 50 },
    rarity: 'rare'
  },
  {
    id: 'poet',
    name: '歌人',
    description: '75首の歌をおぼえた',
    icon: '🎨',
    condition: { type: 'collection', count: 75 },
    rarity: 'rare'
  },
  {
    id: 'master',
    name: '百人一首マスター',
    description: '100首すべての歌をおぼえた！',
    icon: '👑',
    condition: { type: 'collection', count: 100 },
    rarity: 'legendary'
  },
  {
    id: 'collector',
    name: 'コレクター',
    description: 'バッジを6個獲得',
    icon: '🎖️',
    condition: { type: 'badge_count', count: 6 },
    rarity: 'legendary'
  }
]

export const rarityColors = {
  common: '#9CA3AF',
  uncommon: '#10B981',
  rare: '#3B82F6',
  legendary: '#F59E0B'
}

export const rarityLabels = {
  common: 'コモン',
  uncommon: 'アンコモン',
  rare: 'レア',
  legendary: 'レジェンダリー'
}
