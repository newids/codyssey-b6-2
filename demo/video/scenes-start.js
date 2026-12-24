/* 제목 + 0~1단계: 고쳐 쓰는 제목, 메모 입력, 패키지 연결 */
function openingScene() {
  const cover = add(stage, "", {});
  cover.id = "cover";
  const big = { color: "#fff", fontWeight: 700, letterSpacing: "-.03em", lineHeight: "190px" };
  const mask = add(cover, "mask", { x: 130, y: 300, w: 1700, h: 190 });
  const first = text(mask, 0, 0, 150, "메모 앱을");
  const second = text(cover, 130, 490, 150, '<span></span><i class="caret"></i>');
  [first, second].forEach((node) => Object.assign(node.style, big));
  const sub = text(cover, 140, 720, 40, "과제 수행 가이드, 0단계부터 7단계까지");
  sub.style.color = "#fff";
  tl.fromTo(first, { y: 200 }, { y: 0, duration: 0.8, ease: "power4.out" }, 0.2);

  // 치고, 망설이고, 지우고, 더 빠르게 다시 친다. 커서는 망설일 때만 깜빡인다
  const plain = "따라 만든다", draft = typingSteps(plain), final = typingSteps("처음부터 만든다");
  const HESITATE = 16 * FRAME, SLOW = 2 * FRAME, FAST = 1.5 * FRAME;
  const paused = (draft.length - 1) * SLOW, erase = paused + HESITATE;
  const retype = erase + (plain.length + 1) * FAST, done = retype + (final.length - 1) * FAST;
  const [words, caret] = second.children;
  cue("rise", 0.2);
  cue("type", 1, { duration: paused });
  cue("type", 1 + erase, { duration: retype - erase });
  cue("type", 1 + retype, { duration: done - retype });
  drive(1, done + 0.7, (time) => {
    if (time < erase) words.textContent = stepAt(draft, time, SLOW);
    else if (time < retype) words.textContent = plain.slice(0, Math.max(0, plain.length - Math.floor((time - erase) / FAST + 1e-6)));
    else words.textContent = stepAt(final, time - retype, FAST);
    const waiting = time >= done ? time - done : time >= paused && time < erase ? time - paused : 0;
    const isHidden = Math.floor(waiting / (4 * FRAME) + 1e-6) % 2 === 1 || time >= done + HESITATE;
    caret.style.opacity = isHidden ? 0 : 1;
  });
  const end = 1 + done;
  cue("whoosh", end + 1.85);
  enter(sub, end + 0.15, { y: 24 });
  tl.to([first, second, sub], { opacity: 0, duration: 0.25 }, end + 1.75);
  // 파란 화면이 그대로 줄어들어 첫 메모의 입력창이 된다
  tl.to(cover, { left: 350, top: 500, right: 610, bottom: 448, borderRadius: 66, duration: 0.8, ease: "power4.inOut" }, end + 1.85);
  tl.set(cover, { visibility: "hidden" }, end + 2.65);
  return end + 1.85;
}

const FIRST_MEMO = "오늘 배운 것 정리";

/* 빛나며 기다리던 입력창이, 글자가 채워지는 만큼 빛을 거둔다 */
function memoInput(root, t) {
  const box = { x: 350, y: 500, w: 960, h: 132 };
  const halo = add(root, "", box), glass = add(root, "glass", box, '<div class="glow"></div><div class="typed"><span></span><i class="caret"></i></div><div class="save mid"><b>저장</b></div>');
  Object.assign(halo.style, { background: "#1240e0", borderRadius: "66px" });
  const [glow, typed, save] = glass.children, [words, caret] = typed.children;
  const steps = typingSteps(FIRST_MEMO), START = 0.35, PACE = 2 * FRAME, typing = (steps.length - 1) * PACE;
  tl.set([halo, glass], { opacity: 0 }, t);
  drive(t + 0.8, START + typing + 0.75, (time) => {
    const p = outQuint(seg(time, 0, 20 * FRAME)), light = 1 - smooth(seg(time, START, typing));
    const pressed = Math.sin(Math.PI * seg(time, START + typing + 0.25, 0.25));
    glass.style.opacity = time > 0 ? seg(time, 0, 2 * FRAME) : 0;
    glass.style.transform = `scale(${mix(1.25, 1, p)})`;
    glass.style.boxShadow = `0 24px 50px -18px rgba(11,16,32,.28), 0 0 ${60 * light}px rgba(18,64,224,${0.45 * light})`;
    halo.style.opacity = time > 0 ? 0.75 * light : 0;
    halo.style.filter = `blur(${mix(10, 70, p)}px)`;
    halo.style.transform = `translateY(${26 * p}px) scale(${mix(1, 1.05, p)})`;
    glow.style.opacity = light;
    words.textContent = stepAt(steps, time - START, PACE);
    caret.style.opacity = time > 0.07 && time < START + typing + 0.2 ? 1 : 0;
    save.style.transform = `scale(${1 - 0.1 * pressed})`;
  });
  const saved = t + 0.8 + START + typing + 0.5;
  cue("type", t + 0.8 + START, { duration: typing });
  cue("key", saved - 0.25);
  cue("whoosh", saved);
  tl.to([typed, save], { opacity: 0, duration: 0.15 }, saved);
  tl.to(glass, { left: 100, top: 270, width: 560, height: 420, borderRadius: 18, duration: 0.7, ease: "power4.inOut" }, saved);
  tl.to(glass, { backgroundColor: "#1240e0", borderColor: "#1240e0", duration: 0.25 }, saved);
  return { glass, saved };
}

function domainScene(t) {
  const typing = (typingSteps(FIRST_MEMO).length - 1) * 2 * FRAME, d = 1.8 + typing;
  const root = scene(t, "0단계. 도메인 정하기", [[0, "제목 한 줄을 적고 저장하는 것에서 시작한다"], [d, "관리할 대상은 메모 하나, 필드는 5개와 번호(PK)"], [d + 5.2, "화면 흐름은 5개, 없는 메모를 위한 404 안내까지"]]);
  const { glass, saved } = memoInput(root, t);
  const card = add(root, "", { x: 100, y: 270, w: 560, h: 420 });
  card.style.color = "#fff";
  const memo = text(card, 44, 40, 46, `<b>${FIRST_MEMO}</b>`);
  const body = text(card, 44, 130, 28, "라우터 → 서비스 → 저장소 → 템플릿\nPRG 패턴: POST 후 303 리다이렉트");
  body.style.lineHeight = 1.7;
  enter([memo, body], saved + 0.45, { y: 20 }, { duration: 0.4 });
  const u = t + d;
  const fields = [["id", "번호 (PK)", "1"], ["title", "제목", FIRST_MEMO], ["content", "내용", "라우터 → 서비스 → …"],
    ["is_pinned", "중요 표시", "아니요"], ["created_at", "작성일시", "2026-12-23 22:53"], ["updated_at", "수정일시", "2026-12-23 22:53"]];
  const rows = fields.map(([name, label, value], index) => {
    const row = add(root, "box row", { x: 720, y: 270 + index * 108, w: 840, h: 92 },
      `<b class="mono" style="font-size:34px;width:270px;padding-left:30px">${name}</b><span style="font-size:28px;width:180px;color:var(--mute)">${label}</span><span style="font-size:28px">${value}</span>`);
    enter(row, u + 1.2 + index * 0.28, { x: -480, y: 160 - index * 80, scale: 0.6 }, { duration: 0.7 });
    cue("pop", u + 1.4 + index * 0.28, { step: index });
    return row;
  });
  leave([glass, card, ...rows], u + 4.9);
  [["home", "홈"], ["list", "목록"], ["detail", "상세"], ["new", "등록 폼"], ["edit", "수정 폼"], ["missing", "404 안내"]].forEach(([name, label], index) => {
    const x = 100 + (index % 3) * 500, y = 236 + Math.floor(index / 3) * 372;
    const at = u + 5.3 + index * 0.22;
    cue("pop", at + 0.1, { step: index });
    enter(shot(root, name, x, y, 460), at, { y: 60, scale: 0.92 });
    enter(text(root, x + 4, y + 304, 30, `<b>${label}</b>`), at + 0.1, { y: 20 });
  });
  return settle(root, 0, "메모 하나, 화면 여섯 장", "도메인", u + 8.6);
}

/* 터미널이 한 번에 뒤집혀 앱이 되고, 패키지 다섯 개가 동시에 나타나 동시에 연결된다 */
function setupScene(t) {
  const root = scene(t, "1단계. 환경 준비", [[0, "가상환경을 만들고 패키지 5개를 설치한다"], [3.8, "다섯 패키지가 각자 맡은 일로 앱에 붙는다"], [7.2, "설치한 목록을 requirements.txt에 남긴다"]]);
  const space = add(root, "", { x: 0, y: 0, w: 1920, h: 1080 });
  space.style.perspective = "2400px";
  space.style.perspectiveOrigin = "830px 500px";
  const flip = add(space, "flip", { x: 270, y: 250, w: 1120, h: 480 });
  const front = add(flip, "dark face", { x: 0, y: 0, w: 1120, h: 480 });
  const back = add(flip, "fill face mid", { x: 0, y: 0, w: 1120, h: 480 }, '<div><b style="font-size:128px;line-height:1.25">메모 앱</b><p class="mono" style="font-size:58px"></p></div>');
  back.style.transform = "rotateY(180deg)";
  const status = back.querySelector("p");
  ["python3 -m venv .venv", "source .venv/bin/activate", "pip install fastapi uvicorn sqlalchemy jinja2 python-multipart"].forEach((line, index) => {
    type(text(front, 40, 132 + index * 76, 26, `<span style="color:#8ea6ff">$</span> ${line}`, "mono"), t + [0.5, 1, 1.5][index], [0.4, 0.4, 0.9][index]);
  });
  const FLIP = 35 * FRAME, SMALL = 0.44;
  cue("whoosh", t + 2.7);
  tl.fromTo(flip, { opacity: 0 }, { opacity: 1, duration: 0.3 }, t + 0.2);
  drive(t + 2.7, 6.2, (time) => {
    const p = outCubic(seg(time, 0, FLIP)), breath = time > 2 ? 0.012 * Math.sin((time - 2) * 3) : 0;
    flip.style.transform = `scale(${mix(1, SMALL, p) + breath}) rotateY(${180 * p}deg)`;
    // 옆면이 정면을 지나는 순간에만 번쩍인다
    const edge = clamp01(1 - Math.abs(180 * p - 90) / 26);
    [front, back].forEach((face) => { face.style.boxShadow = `0 0 ${90 * edge}px ${14 * edge}px rgba(85,119,245,${edge})`; });
    status.textContent = time < 5.7 ? ".venv" : "requirements.txt";
  });

  const icons = t + 2.7 + FLIP + 3 * FRAME, pipes = icons + 10 * FRAME;
  const spots = [["fastapi", "요청 처리", 100, 270, "M400 340 C500 340 490 440 590 440"], ["uvicorn", "서버 실행", 100, 600, "M400 670 C500 670 490 540 590 540"],
    ["sqlalchemy", "DB 연결", 1260, 270, "M1260 340 C1160 340 1170 440 1070 440"], ["jinja2", "화면 만들기", 1260, 600, "M1260 670 C1160 670 1170 540 1070 540"], ["python-multipart", "폼 읽기", 680, 700, "M830 700 V598"]];
  const tubes = wire(root, spots.map(([, , , , d]) => ({ d, width: 16, color: "#b9c5f0" })));
  const flows = wire(root, spots.map(([, , , , d]) => ({ d, width: 8, color: "#1240e0" })));
  const cards = spots.map(([name, role, x, y]) => {
    const card = add(root, "box mid", { x, y, w: 300, h: 140 }, `<div><b class="mono" style="font-size:28px">${name}</b><p style="font-size:28px;margin-top:6px">${role}</p></div>`);
    tl.fromTo(card, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(1.7)" }, icons);
    return card;
  });
  root.append(space);
  cue("pop", icons + 0.1);
  cue("link", pipes, { step: 2 });
  tubes.forEach((tube) => draw(tube, pipes, 9 * FRAME));
  tl.set(flows, { opacity: 1 }, pipes + 9 * FRAME);
  flows.forEach((flow, index) => {
    const length = flow.getTotalLength(), dash = 26 / length, speed = 140 / length;
    flow.setAttribute("stroke-dasharray", `${dash} ${1 / 2 - dash}`);
    drive(pipes + 9 * FRAME, 6, (time) => flow.setAttribute("stroke-dashoffset", 1 - time * speed - index * 0.17));
  });

  const strip = add(root, "dark", { x: 100, y: 884, w: 1460, h: 80 });
  enter(strip, t + 7.1);
  type(text(strip, 36, 22, 25, '<span style="color:#8ea6ff">$</span> pip freeze | grep -iE "fastapi|uvicorn|sqlalchemy|jinja2|multipart" > requirements.txt', "mono"), t + 7.3, 1);
  tl.to(cards, { backgroundColor: "#d5deff", borderColor: "#1240e0", duration: 0.2 }, t + 8.4);
  return settle(root, 1, "실행 환경 준비 완료", "환경", t + 10);
}
