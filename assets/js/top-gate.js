// 入口画面: 本店・Moveのどちらを押しても、同じ動きで画面が切り替わる。
// アドレスに # が無ければ入口、#honten などがあれば本店を表示する。
(() => {
  const root = document.documentElement;
  const gate = document.querySelector(".tp-gate");
  if (!gate) return;

  const rest = [
    ...document.querySelectorAll("main > :not(.tp-gate)"),
    ...document.querySelectorAll(".site-footer, .sticky-bar"),
  ];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const WASH_MS = 1080; // CSS の tp-wash（0.12s + 0.95s）が終わるまで
  let timer = 0;

  const sync = () => {
    clearTimeout(timer);
    const open = !location.hash || location.hash === "#main";
    root.classList.toggle("gate-open", open);
    root.classList.toggle("gate-closed", !open);
    if (open) root.classList.remove("from-gate-rest");
    gate.classList.remove("is-leaving");
    gate.querySelectorAll(".is-chosen").forEach((el) => el.classList.remove("is-chosen"));
    document.querySelectorAll(".tp-wash").forEach((el) => el.remove());
    rest.forEach((el) => { el.inert = open; });
    if (open || location.hash === "#honten") window.scrollTo({ top: 0, behavior: "instant" });
  };

  // 押した場所を中心に、画面全体を覆う大きさの色の円を広げる
  const spread = (link, event) => {
    const box = link.getBoundingClientRect();
    const byKeyboard = event.detail === 0;
    const x = byKeyboard ? box.left + box.width / 2 : event.clientX;
    const y = byKeyboard ? box.top + box.height / 2 : event.clientY;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) / 0.7;
    const color = link.classList.contains("tp-gate__choice--move") ? "244, 208, 126" : "188, 207, 159";
    const wash = document.createElement("div");
    wash.className = "tp-wash";
    wash.style.cssText = `left:${x}px;top:${y}px;width:${radius * 2}px;height:${radius * 2}px;` +
      `background:radial-gradient(closest-side, rgb(${color}) 72%, rgba(${color}, 0))`;
    document.body.append(wash);
  };

  gate.addEventListener("click", (event) => {
    const link = event.target.closest(".tp-gate__choice");
    // 新しいタブで開く操作などは、ブラウザの標準の動きに任せる
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (gate.classList.contains("is-leaving")) return;
    gate.classList.add("is-leaving");
    link.classList.add("is-chosen");
    const toMove = link.classList.contains("tp-gate__choice--move");
    if (!calm.matches) spread(link, event);
    timer = setTimeout(() => {
      if (toMove) {
        try { sessionStorage.setItem("tp-from-gate", "1"); } catch (error) { /* 保存できなくても移動はする */ }
      } else {
        root.classList.add("from-gate-rest");
        setTimeout(() => root.classList.remove("from-gate-rest"), 1400);
      }
      location.href = link.href;
    }, calm.matches ? 0 : WASH_MS);
  });

  // 「本文へ移動」（#main）では、今見ている画面のままにする
  window.addEventListener("hashchange", () => { if (location.hash !== "#main") sync(); });
  window.addEventListener("pageshow", sync);
  sync();
})();
