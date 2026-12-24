(function () {
  var box = document.querySelector("[data-hero-slides]");
  if (!box) return;
  var slides = Array.prototype.slice.call(box.querySelectorAll("img"));
  var dots = Array.prototype.slice.call(box.querySelectorAll(".mv-slides__dots button"));
  var toggle = box.querySelector(".mv-slides__toggle");
  var controls = box.querySelector(".mv-slides__controls");
  var english = document.documentElement.lang === "en";
  var now = 0;
  var wanted = 0;
  var timer = null;
  var visible = true;
  var stopped = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function load(image) {
    if (!image.dataset.src) return;
    var source = image.parentNode.querySelector("source[data-srcset]");
    if (source) source.srcset = source.dataset.srcset;
    if (image.dataset.srcset) {
      image.sizes = slides[0].sizes;
      image.srcset = image.dataset.srcset;
    }
    image.src = image.dataset.src;
    delete image.dataset.src;
  }

  function paint(next) {
    slides[now].classList.remove("is-on");
    slides[now].setAttribute("aria-hidden", "true");
    now = next;
    slides[now].classList.add("is-on");
    slides[now].removeAttribute("aria-hidden");
    dots.forEach(function (dot, i) {
      if (i === now) dot.setAttribute("aria-current", "true"); else dot.removeAttribute("aria-current");
    });
  }

  function go(next) {
    var image = slides[next];
    wanted = next;
    load(image);
    function ready() { if (wanted === next && image.naturalWidth) paint(next); }
    if (image.decode) image.decode().then(ready, ready); else if (image.complete) ready(); else image.onload = ready;
  }

  function schedule() {
    clearInterval(timer);
    timer = null;
    if (!stopped && visible && !document.hidden) timer = setInterval(function () { go((now + 1) % slides.length); }, Number(box.dataset.interval) || 5000);
    toggle.classList.toggle("is-playing", !stopped);
    toggle.setAttribute("aria-label", english ? (stopped ? "Play slideshow" : "Pause slideshow") : (stopped ? "写真の切り替えを再開する" : "写真の切り替えを止める"));
  }

  dots.forEach(function (dot, i) { dot.addEventListener("click", function () { go(i); schedule(); }); });
  toggle.addEventListener("click", function () { stopped = !stopped; schedule(); });
  document.addEventListener("visibilitychange", schedule);

  var startX = null;
  var startY = 0;
  box.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; startY = e.touches[0].clientY; }, { passive: true });
  box.addEventListener("touchend", function (e) {
    if (startX === null) return;
    var x = e.changedTouches[0].clientX - startX;
    var y = e.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(x) < 40 || Math.abs(x) < Math.abs(y)) return;
    go((now + (x < 0 ? 1 : slides.length - 1)) % slides.length);
    schedule();
  }, { passive: true });

  function start() {
    controls.hidden = false;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) { visible = entries[entries.length - 1].isIntersecting; if (visible) slides.forEach(load); schedule(); }).observe(box);
    } else { slides.forEach(load); schedule(); }
  }
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();
