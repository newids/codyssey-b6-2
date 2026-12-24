/* 재생 조작. ?render 로 열면 조작부를 숨기고 window.seek(초)만 제공한다 (render.cjs 가 사용). */
const isRender = new URLSearchParams(location.search).has("render");
const playButton = document.getElementById("play");
const seekBar = document.getElementById("seek");
const clock = document.getElementById("clock");
const fit = document.getElementById("fit");
const format = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

window.seek = (seconds) => { tl.seek(seconds, false); };
window.duration = tl.duration();
window.chapters = chapters;
const rounded = (seconds) => Number(seconds.toFixed(3));
window.soundPlan = () => ({
  duration: rounded(tl.duration()),
  chapters: chapters.map(rounded),
  cues: cues.map((item) => ({ ...item, at: rounded(item.at), duration: rounded(item.duration) })).sort((a, b) => a.at - b.at),
});

function resize() {
  const scale = Math.min(fit.clientWidth / 1920, fit.clientHeight / 1080);
  stage.style.transform = `translate(${(fit.clientWidth - 1920 * scale) / 2}px,${(fit.clientHeight - 1080 * scale) / 2}px) scale(${scale})`;
}
function refresh() {
  seekBar.value = tl.progress() * 1000;
  clock.textContent = `${format(tl.time())} / ${format(tl.duration())}`;
  playButton.textContent = tl.isActive() ? "일시 정지" : "재생";
  syncSound();
}
function toggle() {
  if (tl.isActive()) tl.pause();
  else if (tl.progress() === 1) tl.restart();
  else tl.play();
  refresh();
}
function jump(direction) {
  const now = tl.time();
  const target = direction > 0 ? chapters.find((at) => at > now + 0.1) : [0, ...chapters].reverse().find((at) => at < now - 1);
  tl.seek(target ?? (direction > 0 ? tl.duration() : 0));
  refresh();
}

if (isRender) document.body.classList.add("render");
else {
  gsap.ticker.lagSmoothing(0); // 화면이 잠깐 밀려도 소리와 같은 시각으로 따라잡는다
  tl.eventCallback("onUpdate", refresh);
  tl.eventCallback("onComplete", refresh);
  playButton.addEventListener("click", toggle);
  soundButton.addEventListener("click", toggleSound);
  seekBar.addEventListener("input", () => { tl.pause(); tl.progress(seekBar.value / 1000); refresh(); });
  addEventListener("keydown", (event) => {
    if (event.code === "Space" && event.target.tagName !== "BUTTON") { event.preventDefault(); toggle(); }
    if (event.code === "KeyM" && !event.repeat) toggleSound();
    if (event.target === seekBar) return;
    if (event.key === "ArrowRight") jump(1);
    if (event.key === "ArrowLeft") jump(-1);
  });
  addEventListener("resize", resize);
  resize();
  refresh();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) document.fonts.ready.then(toggle);
}
