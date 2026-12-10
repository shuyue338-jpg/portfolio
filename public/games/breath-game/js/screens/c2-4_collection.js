/* 生物按探索发现，海域藏品按成就领取记录展示。 */
(function () {
  "use strict";
  const creatures = [
    { id: 'dolphin', number: '01', name: '小海豚', level: 0 },
    { id: 'crab', number: '02', name: '小螃蟹', level: 1, image: 'assets/collection/02-crab.webp', scale: 0.74 },
    { id: 'spiral-shell', number: '03', name: '螺旋贝壳', level: 3, rewardLevel: 3, image: 'assets/rewards/spiral-shell.webp', scale: 0.62 },
    { id: 'tidal-pearl', number: '04', name: '贝壳珍珠', level: 6, rewardLevel: 6, image: 'assets/rewards/tidal-pearl.webp', scale: 0.62 },
    { id: 'blue-crystal', number: '05', name: '蓝色水晶', level: 9, rewardLevel: 9, image: 'assets/rewards/blue-crystal.webp' },
    { id: 'pufferfish', number: '06', name: '小河豚', level: 4, image: 'assets/collection/06-pufferfish.webp', scale: 0.74 },
    { id: 'electric-eel', number: '07', name: '小电鳗', level: 5, image: 'assets/collection/07-electric-eel.webp', scale: 0.74 },
    { id: 'anglerfish', number: '08', name: '小鮟鱇', level: 7, image: 'assets/collection/08-anglerfish.webp', scale: 0.76 },
    { id: 'tropical-fish', number: '09', name: '小热带鱼', level: 2, image: 'assets/collection/09-tropical-fish.webp', scale: 0.74 },
  ];
  function found(creature, data) {
    if (creature.rewardLevel) return Boolean(data.claimedRewards && data.claimedRewards[creature.rewardLevel]);
    if (!creature.level) return true;
    const index = creature.level - 1;
    return Boolean(data.cleared[Math.floor(index / 3)] && data.cleared[Math.floor(index / 3)][index % 3]);
  }
  function mount() {
    document.querySelectorAll('.coll-cell:not(:disabled)').forEach(button => {
      button.addEventListener('click', function () {
        const creature = creatures.find(item => item.id === this.dataset.characterId);
        if (!creature) return;
        document.querySelector('.collection-detail strong').textContent = creature.name;
      });
    });
  }
  window.Screens['c2-4'] = {
    render() {
      const data = window.SaveStore.getActive().data;
      const cells = creatures.map((creature, index) => {
        const available = found(creature, data);
        const image = creature.image || 'assets/collection/01-dolphin.webp';
        if (creature.image) window.CharacterStage.register(creature.id, { number: creature.number, name: creature.name, image: creature.image, scale: creature.scale || 1 });
        return `<button class="coll-cell${index === 0 ? ' is-selected' : ''}${available ? '' : ' is-undiscovered'}" type="button" ${available ? `data-character-id="${creature.id}"` : 'disabled'} aria-label="${available ? creature.name : '尚未发现'}" aria-pressed="${index === 0}">
          <span class="panel-box coll-cell__surface" aria-hidden="true"></span>
          <span class="coll-thumb" aria-hidden="true"><img src="${image}" alt="" draggable="false"></span>
          <span class="coll-index" aria-hidden="true">${creature.number}</span>
          <span class="coll-name">${available ? creature.name : '<svg class="collection-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'}</span>
        </button>`;
      }).join('');
      window.requestAnimationFrame(mount);
      return window.Scene.page({ id: 'c2-4', title: '图鉴', back: 'c2', content: `
        <p class="collection-count">已发现 ${creatures.filter(creature => found(creature, data)).length} / ${creatures.length}</p>
        <div class="panel-grid-3x3" role="group" aria-label="探索发现">${cells}</div>
        <div class="collection-detail" role="status"><strong>小海豚</strong></div>
      ` });
    },
  };
})();
