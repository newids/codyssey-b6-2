/* 무대에 요소를 놓고 움직이는 공용 함수. 모든 움직임은 타임라인 tl 하나에 절대 시각으로 들어간다. */
const stage = document.getElementById("stage");
const tl = gsap.timeline({ paused: true, defaults: { duration: 0.6, ease: "power3.out" } });
/* 효과음이 날 자리. 길이가 있는 소리는 duration, 음이 차례로 올라가는 소리는 step 을 쓴다. sound/build_sound.py 가 읽는다. */
const cues = [];
const cue = (name, at, { duration = 0, step = 0 } = {}) => cues.push({ name, at, duration, step });
const SCREEN_RATIO = 0.64;
const TOWER = { x: 1640, w: 190, h: 88, gap: 8, bottom: 980 };
const WORK = { x: 100, y: 212, w: 1460, h: 768 };

function add(parent, cls, { x, y, w, h } = {}, html = "") {
  const node = document.createElement("div");
  node.className = cls;
  const px = { left: x, top: y, width: w, height: h };
  Object.entries(px).forEach(([key, value]) => { if (value !== undefined) node.style[key] = `${value}px`; });
  node.innerHTML = html;
  parent.append(node);
  return node;
}
const text = (parent, x, y, size, html, cls = "", w) => {
  const node = add(parent, cls, { x, y, w }, html);
  node.style.fontSize = `${size}px`;
  if (!w) node.style.whiteSpace = "pre";
  return node;
};
const shot = (parent, name, x, y, w) =>
  add(parent, "shot", { x, y, w, h: Math.round(w * SCREEN_RATIO) }, `<img src="shots/${name}.png" alt="">`);

function wire(parent, paths) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", 1920);
  svg.setAttribute("height", 1080);
  svg.style.left = svg.style.top = 0;
  parent.append(svg);
  return paths.map(({ d, color = "#1240e0", width = 4 }) => {
    const path = document.createElementNS(ns, "path");
    const attrs = { d, fill: "none", stroke: color, "stroke-width": width, "stroke-linecap": "round", pathLength: 1, "stroke-dasharray": 1, "stroke-dashoffset": 1 };
    Object.entries(attrs).forEach(([key, value]) => path.setAttribute(key, value));
    path.style.opacity = 0;
    svg.append(path);
    return path;
  });
}
const draw = (path, at, duration = 0.5) => {
  tl.set(path, { opacity: 1 }, at);
  tl.to(path, { attr: { "stroke-dashoffset": 0 }, duration, ease: "power2.inOut" }, at);
};

const enter = (node, at, from = { y: 40 }, extra = {}) =>
  tl.fromTo(node, { opacity: 0, ...from }, { opacity: 1, x: 0, y: 0, scale: 1, ...extra }, at);
const leave = (node, at) => tl.to(node, { opacity: 0, duration: 0.3, ease: "power2.in" }, at);
const type = (node, at, duration) => {
  cue("type", at, { duration });
  tl.fromTo(node, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration, ease: `steps(${Math.max(8, Math.round(duration * 28))})` }, at);
};
const pulse = (node, at, to, back) => {
  tl.to(node, { ...to, duration: 0.18 }, at);
  tl.to(node, { ...back, duration: 0.4 }, at + 0.45);
};

/* 장면 하나: 제목은 고정, 설명은 [시각, 문장] 순서로 바뀐다 */
function scene(start, title, captions) {
  const root = add(stage, "scene");
  tl.set(root, { visibility: "visible" }, start);
  enter(add(root, "h", {}, title), start, { y: 50 });
  captions.forEach(([at, words], index) => {
    const node = add(root, "cap", {}, words);
    enter(node, start + at, { y: 16 }, { duration: 0.4 });
    if (captions[index + 1]) leave(node, start + captions[index + 1][0] - 0.3);
  });
  return root;
}

const slotTop = (index) => TOWER.bottom - (index + 1) * TOWER.h - index * TOWER.gap;
const slots = [...Array(8).keys()].map((index) => add(stage, "slot", { y: slotTop(index) }));
const blocks = [];

/* 장면의 결과 문장이 작업 영역을 덮은 뒤, 줄어들며 탑의 다음 칸에 쌓인다 */
function settle(root, index, result, label, at) {
  const node = add(stage, "blk", WORK, `<div class="big mid">${result}</div><div class="small mid">${index} ${label}</div>`);
  const box = { left: WORK.x, top: WORK.y, width: WORK.w, height: WORK.h };
  cue("rise", at);
  cue("dock", at + 2, { step: index });
  tl.set(node, { visibility: "visible" }, at);
  tl.fromTo(node, { clipPath: "inset(100% 0 0 0 round 18px)" }, { clipPath: "inset(0% 0 0 0 round 18px)", duration: 0.45, ease: "power4.inOut" }, at);
  tl.fromTo(node.firstChild, { y: 70 }, { y: 0, duration: 0.6 }, at + 0.15);
  tl.set(root, { visibility: "hidden" }, at + 1.55);
  tl.to(node.firstChild, { opacity: 0, duration: 0.15 }, at + 1.5);
  tl.fromTo(node, box, { left: TOWER.x, top: slotTop(index), width: TOWER.w, height: TOWER.h, duration: 0.6, ease: "power4.inOut", immediateRender: false }, at + 1.5);
  tl.to(node.lastChild, { opacity: 1, duration: 0.2 }, at + 1.9);
  blocks.push(node);
  return at + 1.9;
}
