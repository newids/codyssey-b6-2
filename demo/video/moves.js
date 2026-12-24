/* 여러 값이 함께 움직이는 동작용 도구. paint(지난 초)가 화면을 시각의 함수로 그리므로 앞뒤 어디로 이동해도 같은 화면이 나온다. */
const FRAME = 1 / 30;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const mix = (from, to, p) => from + (to - from) * p;
const seg = (time, start, length) => clamp01((time - start) / length);
const smooth = (p) => p * p * (3 - 2 * p);
const outCubic = (p) => 1 - (1 - p) ** 3;
const outQuint = (p) => 1 - (1 - p) ** 5;
const outBack = (p) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;

/* CSS cubic-bezier 와 같은 곡선 */
function bezier(x1, y1, x2, y2) {
  const at = (a, b, u) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  return (x) => {
    if (x <= 0 || x >= 1) return clamp01(x);
    let low = 0, high = 1;
    for (let step = 0; step < 24; step += 1) {
      const middle = (low + high) / 2;
      if (at(x1, x2, middle) < x) low = middle; else high = middle;
    }
    return at(y1, y2, low);
  };
}
const easeFall = bezier(0.5, 0.05, 0.6, 1);
const easeSwift = bezier(0.7, 0, 0.15, 1);

function drive(at, duration, paint) {
  let now = 0;
  const state = { get time() { return now; }, set time(value) { now = value; paint(value); } };
  paint(0);
  tl.fromTo(state, { time: 0 }, { time: duration, duration, ease: "none" }, at);
}

/* 한글 자판처럼 자모가 모여 글자가 되는 중간 모습들: 처 → ["ㅊ", "처"] */
const INITIALS = [..."ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"];
function syllableSteps(letter) {
  const code = letter.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return [letter];
  const open = String.fromCharCode(0xac00 + code - (code % 28));
  return [INITIALS[Math.floor(code / 588)], open, ...(code % 28 ? [letter] : [])];
}
const typingSteps = (words) => ["", ...[...words].flatMap((letter, index) =>
  syllableSteps(letter).map((shape) => words.slice(0, index) + shape))];
const stepAt = (steps, time, pace) => steps[Math.min(steps.length - 1, Math.max(0, Math.floor(time / pace + 1e-6)))];
