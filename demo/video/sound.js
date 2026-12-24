/* 사운드트랙(sound/soundtrack.m4a)을 타임라인에 맞춰 튼다. 시각의 기준은 타임라인이고, 어긋나면 소리를 옮긴다. */
const track = document.getElementById("track");
const soundButton = document.getElementById("sound");
const MAX_DRIFT = 0.12;

function showSound() { soundButton.textContent = track.muted ? "소리 켜기" : "소리 끄기"; }
function alignSound() {
  if (track.seeking) return;
  if (Math.abs(track.currentTime - tl.time()) > MAX_DRIFT) track.currentTime = tl.time();
}
async function startSound() {
  alignSound();
  try {
    await track.play();
  } catch (error) {
    if (error.name === "AbortError") return; // 재생을 준비하는 사이에 멈춘 경우
    if (error.name !== "NotAllowedError") {
      track.muted = true;
      soundButton.disabled = true;
      soundButton.textContent = "소리 없음";
      return;
    }
    // 브라우저는 사용자가 누르기 전에 나는 소리를 막는다. 화면은 그대로 두고 소리 켜기를 기다린다
    track.muted = true;
    showSound();
  }
}
/* 타임라인의 재생 상태를 소리에 그대로 옮긴다 */
function syncSound() {
  if (tl.isActive() && track.paused && !track.muted) startSound();
  else if (!tl.isActive() && !track.paused) track.pause();
  if (!track.paused) alignSound();
}
function toggleSound() {
  track.muted = !track.muted;
  showSound();
  syncSound();
}
