/* 兼容旧入口：记录与趋势已合并到历史页。 */
window.Screens.p3 = {
  render() {
    window.requestAnimationFrame(function () {
      if (window.App.getScreen() === "p3") window.App.navigate("p2");
    });
    return window.Screens.p2.render();
  },
};
