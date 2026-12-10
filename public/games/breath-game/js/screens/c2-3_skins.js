/* 外观沿用原三泡泡展示，不影响关卡内的角色动作。 */
(function () {
  "use strict";
  const styles = [
    { id: 'default', name: '小海豚', image: 'assets/主角-小海豚 定稿.webp' },
    { id: 'skin-coral', name: '珊瑚装饰', image: 'assets/主角-小海豚 皮肤外观1.webp' },
    { id: 'skin-cyan', name: '青色装饰', image: 'assets/主角-小海豚 皮肤外观2.webp' },
  ];
  window.Screens['c2-3'] = {
    render() {
      const data = window.SaveStore.getActive().data;
      const rings = styles.map((style, index) => {
        const position = ['center', 'left', 'right'][index];
        const available = index === 0 || (data.unlockedSkins || []).includes(style.id);
        return `<div class="ring-slot c3-ring c3-ring--${position}" role="button" tabindex="0" data-appearance="${style.id}" aria-label="${style.name}，${available ? '已解锁' : '未解锁'}">
          <span class="ring-float">
            <span class="ring-preview c3-ring-preview"><img src="${style.image}" alt="" draggable="false"></span>
            <span class="ring-bubble" aria-hidden="true"></span>
            <span class="ring-index c3-index c3-index--${position}">${String(index + 1).padStart(2, '0')}</span>
            <span class="appearance-caption"><strong>${style.name}</strong></span>
            ${available ? '' : '<span class="ring-state" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>'}
          </span>
        </div>`;
      }).join('');
      window.requestAnimationFrame(function () { window.SeaUI.bindRingFocus(document.querySelector('.scr-c2-3')); });
      return window.Scene.page({ id: 'c2-3', title: '外观', back: 'c2', content: rings });
    },
  };
})();
