// 効果音は鳴らなくてもゲームを進められるため、再生の失敗は警告に残すだけにする。
// 読み込みに失敗した音声の play() は、要素が DOM から外れるまで決着しないことがある。
// 呼び出し側が await して後続の処理を止めないように、Promise は返さない。
export function playSound (audio) {
  audio.play().catch((err) => {
    console.warn('効果音を再生できませんでした', err)
  })
}
