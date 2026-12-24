/* 5~6단계: 템플릿, PRG·404·검증 */

/* 목록 화면(app/templates/memos/list.html)의 요소. 자리와 내용은 shots/list.png 와 같다. [x, y, w, h, 모양, 내용, 내려앉는 시각] */
const PAGE_PARTS = [
  [38, 28, 300, 44, "p-brand", "나의 메모 앱", 0.9], [1281, 28, 100, 44, "p-link", "메모 목록", 1.25], [1395, 19, 166, 67, "p-main", "새 메모 작성", 1.45],
  [224, 196, 400, 70, "p-title", "메모 목록", 1.75], [1209, 200, 167, 68, "p-main", "새 메모 작성", 2.05],
  [224, 335, 1049, 76, "p-field", "제목 또는 내용으로 검색", 2.35], [1286, 335, 90, 76, "p-btn", "검색", 2.55],
  ...[["<i>중요</i>FastAPI 핵심 키워드", "22:53"], ["PRG 패턴 정리", "22:54"], ["내일 할 일", "22:53"], ["오늘 배운 것 정리", "22:53"]].map(([title, time], index) =>
    [224, 437 + index * 105.3, 1152, 92, "p-row", `<b>${title}</b><small>2026-12-23 ${time}</small><u>상세보기</u>`, 2.85 + index * 0.3]),
];
/* [시각, 바라보는 점 x, y, 배율, 앞뒤 기울기, 회전] */
const TOUR_PATH = [[0, 330, 190, 1.75, 58, -20], [1.7, 1080, 250, 1.7, 55, -9], [3.4, 720, 600, 1.5, 47, 9], [5, 800, 512, 0.71, 0, 0]];

/* 지나온 점들을 멈추지 않고 부드럽게 잇는다 */
function tourAt(time) {
  const index = Math.min(TOUR_PATH.length - 2, Math.max(0, TOUR_PATH.findLastIndex(([at]) => at <= time)));
  const [from, to] = [TOUR_PATH[index], TOUR_PATH[index + 1]], span = to[0] - from[0], p = clamp01((time - from[0]) / span);
  const slope = (key, k) => (key === 0 || key === TOUR_PATH.length - 1 ? 0 : (TOUR_PATH[key + 1][k] - TOUR_PATH[key - 1][k]) / (TOUR_PATH[key + 1][0] - TOUR_PATH[key - 1][0]));
  return [1, 2, 3, 4, 5].map((k) => (2 * p ** 3 - 3 * p ** 2 + 1) * from[k] + (p ** 3 - 2 * p ** 2 + p) * span * slope(index, k)
    + (3 * p ** 2 - 2 * p ** 3) * to[k] + (p ** 3 - p ** 2) * span * slope(index + 1, k));
}

/* 화면 위를 낮게 날며 훑는다. 떠 있던 요소가 카메라가 지나가는 순서대로 제 그림자 위에 내려앉는다 */
function pageTour(root, at) {
  const HIGH = 95, FALL = 0.8;
  const view = add(root, "tour", { x: 100, y: 224, w: 1460, h: 756 });
  const page = add(view, "page deep", { x: 0, y: 0, w: 1600, h: 1024 }, '<div class="p-head"></div>');
  const parts = PAGE_PARTS.map(([x, y, w, h, look, html, land]) => {
    const [shade, body] = ["p-shade", ""].map((extra) => add(page, `${look} ${extra}`, { x, y, w, h }, html));
    cue("pop", at + land - 0.05, { step: PAGE_PARTS.findIndex((part) => part[6] === land) % 6 });
    return { shade, body, land };
  });
  const haze = add(view, "haze", { x: 0, y: 0, w: 1460, h: 330 });
  enter(view, at, { y: 40 }, { duration: 0.4 });
  drive(at, 5.4, (time) => {
    const [x, y, zoom, tilt, turn] = tourAt(time);
    page.style.transform = `translate(730px,378px) scale(${zoom}) rotateX(${tilt}deg) rotateZ(${turn}deg) translate(${-x}px,${-y}px)`;
    haze.style.opacity = clamp01(tilt / 40);
    parts.forEach(({ shade, body, land }) => {
      const height = HIGH * (1 - easeFall(seg(time, land - FALL, FALL)));
      const seen = seg(time, land - FALL - 0.45, 0.35);
      body.style.opacity = seen;
      body.style.transform = `translateZ(${height + 1}px)`;
      shade.style.transform = `translate(${height * 0.22}px,${height * 0.3}px) scale(${1 + height * 0.0011})`;
      shade.style.filter = `brightness(0) blur(${2 + height * 0.09}px)`;
      shade.style.opacity = height < 1 ? 0 : seen * Math.min(0.22, 0.08 + height * 0.0016);
    });
  });
  const tag = add(root, "pill bl mid", { x: 1130, y: 60, w: 430, h: 72 }, `<b class="mono" style="font-size:26px">{% extends "base.html" %}</b>`);
  enter(tag, at + 0.3, { y: 16 });
  return [view, tag];
}

function templateScene(t) {
  const root = scene(t, "5단계. 템플릿", [[0, "base.html이 깔아 둔 틀 위에 목록 화면의 내용이 내려앉는다"], [7, "입력칸의 name이 함수의 파라미터 이름과 같아야 값이 도착한다"], [12, "삭제는 링크(GET)가 아니라 POST 버튼으로 보낸다"]]);
  const tour = pageTour(root, t + 0.2);
  cue("whoosh", t + 0.3);
  leave(tour, t + 6.6);
  t += 3;

  const form = add(root, "box", { x: 100, y: 250, w: 620, h: 700 });
  const code = add(root, "dark", { x: 900, y: 250, w: 660, h: 700 });
  const second = [form, code];
  enter(form, t + 4.1, { x: -60 });
  enter(code, t + 4.1, { x: 60 });
  text(form, 36, 28, 27, '&lt;form method="post" action="/memos"&gt;', "mono").style.fontSize = "23px";
  text(code, 36, 28, 25, '@router.post("")\ndef create_memo(', "mono").style.lineHeight = 1.6;
  text(code, 36, 628, 25, "):", "mono");
  const rows = [["제목", "title", "PRG 패턴 정리", 'title: str = Form("")', 180], ["내용", "content", "POST 처리 후 303", 'content: str = Form("")', 360], ["중요 메모로 표시", "is_pinned", "기본값 False", "is_pinned: bool = Form(False)", 540]];
  const lines = wire(root, rows.map(([, , , , y]) => ({ d: `M686 ${250 + y} H930` })));
  second.push(...lines);
  rows.forEach(([name, key, value, param, y], index) => {
    const at = t + 5 + index * 0.9;
    text(form, 36, y - 74, 27, `<b>${name}</b>  <span class="mono" style="color:var(--blue)">name="${key}"</span>`);
    const isSent = key !== "is_pinned"; // 체크하지 않은 체크박스는 브라우저가 보내지 않는다
    const field = add(form, "box", { x: 34, y: y - 32, w: 548, h: 72 }, `<div style="left:24px;top:15px;font-size:27px;white-space:nowrap">${isSent ? value : "체크 안 함 (전송되지 않음)"}</div>`);
    field.style.borderRadius = "10px";
    const target = text(code, 64, y - 20, 27, param, "mono");
    if (isSent) cue("link", at + 0.25, { step: index });
    cue("pop", at + 0.75, { step: index * 2 });
    if (isSent) draw(lines[index], at, 0.35);
    const token = add(root, "pill am mid", { x: 160, y: 250 + y - 30, w: 300, h: 60 }, `<span style="font-size:27px">${value}</span>`);
    if (isSent) {
      enter(token, at - 0.1, { scale: 0.8 }, { duration: 0.25 });
      tl.to(token, { x: 1060, y: 62, duration: 0.6, ease: "power3.inOut" }, at + 0.25);
    } else tl.fromTo(token, { opacity: 0, x: 1060, y: 82 }, { opacity: 1, y: 62, duration: 0.3 }, at + 0.6);
    tl.to(target, { color: "#ffd08a", duration: 0.2 }, at + 0.7);
    second.push(token);
  });
  leave(second, t + 8.7);

  const ways = [["링크 (GET)", '&lt;a href="/memos/4/delete"&gt;', "주소만 열려도 지워질 수 있다", "rd", "쓰지 않음"], ["버튼 (POST)", '&lt;form method="post" action="/memos/4/delete"&gt;', "버튼을 눌러야만 지워진다", "bl", "사용"]];
  ways.forEach(([title, tag, why, tone, verdict], index) => {
    const card = add(root, "box", { x: 100, y: 270 + index * 330, w: 1460, h: 290 });
    enter(card, t + 9.1 + index * 0.9, { x: -80 });
    text(card, 44, 34, 48, `<b>${title}</b>`);
    text(card, 44, 122, 30, tag, "mono");
    text(card, 44, 194, 32, why);
    const stamp = add(card, `pill ${tone} mid`, { x: 1130, y: 95, w: 280, h: 96 }, `<b style="font-size:38px">${verdict}</b>`);
    cue(tone === "rd" ? "error" : "success", t + 9.9 + index * 0.9);
    tl.fromTo(stamp, { opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, duration: 0.35, ease: "power4.in" }, t + 9.6 + index * 0.9);
  });
  return settle(root, 5, "입력값이 함수까지 도착", "템플릿", t + 12.3);
}

function requestScene(t) {
  const root = scene(t, "6단계. PRG, 404, 검증", [[0, "PRG: 저장한 뒤 화면을 그리지 않고 303으로 다른 주소에 보낸다"], [6, "그래서 F5를 눌러도 다시 나가는 요청은 GET뿐이다"],
    [10.2, "404: 없는 메모는 서비스가 알리고 main.py가 안내 화면을 그린다"], [15.4, "검증: 제목이 비면 저장하지 않고 입력하던 폼을 돌려준다"]]);
  const part = add(root, "", { x: 0, y: 0, w: 1920, h: 1080 });
  const browser = add(part, "box", { x: 100, y: 290, w: 600, h: 456 });
  browser.style.overflow = "hidden";
  enter(browser, t + 0.3, { x: -60 });
  const urls = ["/memos/new", "/memos/4?msg=created"].map((url) => text(browser, 24, 18, 25, url, "mono"));
  const screens = ["filled", "created"].map((name) => {
    const image = add(browser, "", { x: 0, y: 70, w: 596, h: 382 }, `<img src="shots/${name}.png" alt="" style="left:0;top:0;width:596px">`);
    return image;
  });
  const server = add(part, "dark", { x: 1210, y: 290, w: 350, h: 456 }, '<div class="mono" style="left:34px;top:28px;font-size:30px;font-weight:600">memos</div>');
  enter(server, t + 0.3, { x: 60 });
  const counts = [3, 4].map((count) => add(server, "mid", { x: 0, y: 110, w: 350, h: 260 }, `<b style="font-size:210px;letter-spacing:-.04em">${count}</b>`));
  text(server, 34, 374, 30, "저장된 메모 수");
  const steps = [["POST /memos", "am", 1], ["303 → /memos/4", "am", -1], ["GET /memos/4", "bl", 1], ["200 상세 화면", "bl", -1]];
  const arrows = wire(part, steps.map(([, tone, way], index) => {
    const y = 376 + index * 112, color = tone === "am" ? "#8a4b00" : "#1240e0";
    return { color, d: way > 0 ? `M730 ${y} H1180 M1162 ${y - 14} L1180 ${y} L1162 ${y + 14}` : `M1180 ${y} H730 M748 ${y - 14} L730 ${y} L748 ${y + 14}` };
  }));
  const labels = steps.map(([words, tone], index) => {
    const node = add(part, "mid", { x: 730, y: 318 + index * 112, w: 450, h: 50 }, `<b class="mono" style="font-size:28px;color:var(--${tone === "am" ? "amber" : "blue"})">${words}</b>`);
    const at = t + 1.2 + index * 0.95;
    enter(node, at, { y: 12 }, { duration: 0.3 });
    draw(arrows[index], at + 0.1, 0.45);
    cue("link", at + 0.1, { step: index });
    return node;
  });
  tl.set([urls[1], screens[1], counts[1]], { opacity: 0 }, t);
  tl.to(counts[0], { opacity: 0, y: -80, duration: 0.3 }, t + 1.75);
  cue("hit", t + 1.9, { step: 2 });
  tl.fromTo(counts[1], { opacity: 0, y: 80 }, { opacity: 1, y: 0, duration: 0.4, immediateRender: false }, t + 1.85);
  tl.set([urls[0], screens[0]], { opacity: 0 }, t + 4.6);
  tl.set([urls[1], screens[1]], { opacity: 1 }, t + 4.6);
  tl.to([arrows[0], arrows[1], labels[0], labels[1]], { opacity: 0.18, duration: 0.3 }, t + 6);
  const key = add(part, "key mid", { x: 100, y: 800, w: 140, h: 120 }, "F5");
  enter(key, t + 5.9);
  [0, 1, 2].forEach((index) => {
    const at = t + 6.7 + index * 0.75;
    cue("key", at);
    cue("pop", at + 0.6, { step: 2 });
    tl.to(key, { y: 10, backgroundColor: "#d5deff", duration: 0.1 }, at);
    tl.to(key, { y: 0, backgroundColor: "#ffffff", duration: 0.2 }, at + 0.14);
    [[2, 730, 1130, 0.1], [3, 1130, 730, 0.4]].forEach(([lane, from, to, wait]) => {
      const dot = add(part, "fill", { x: 0, y: 376 + lane * 112 - 14, w: 50, h: 28 });
      tl.set(dot, { opacity: 0 }, t);
      tl.fromTo(dot, { opacity: 1, x: from }, { x: to, duration: 0.28, ease: "power1.inOut", immediateRender: false }, at + wait);
      tl.set(dot, { opacity: 0 }, at + wait + 0.29);
    });
    enter(add(part, "pill bl mid", { x: 270 + index * 230, y: 825, w: 210, h: 70 }, '<b class="mono" style="font-size:28px">GET 200</b>'), at + 0.55, { scale: 0.8 }, { duration: 0.25 });
  });
  enter(text(part, 980, 834, 36, "메모 수 <b>4 → 4</b>"), t + 8.9, { x: -24 });
  leave(part, t + 9.9);

  const chain = (start, name, items, flip) => {
    const group = add(root, "", { x: 0, y: 0, w: 1920, h: 1080 });
    const picture = shot(group, name, flip ? 100 : 700, 270, 860);
    items.forEach(([head, detail, tone], index) => {
      const card = add(group, tone === "rd" ? "box rd" : "box", { x: flip ? 1000 : 100, y: 270 + index * 190, w: 560, h: 170 },
        `<div class="mono" style="left:30px;top:28px;font-size:29px;font-weight:600">${head}</div><div style="left:30px;top:92px;font-size:29px;white-space:nowrap">${detail}</div>`);
      cue(tone === "rd" ? "error" : "pop", start + 0.2 + index * 0.8, { step: index });
      enter(card, start + 0.1 + index * 0.8, { y: -50 }, { duration: 0.45 });
    });
    enter(picture, start + (flip ? 0 : 2.4), { x: flip ? -80 : 80 });
    return group;
  };
  const missing = chain(t + 10.4, "missing", [["GET /memos/4", "삭제한 메모의 주소를 연다"], ["MemoNotFoundError", "서비스: 4번 메모가 없다", "rd"], ["404 not_found.html", "main.py: 안내 화면을 그린다"]], false);
  leave(missing, t + 15.1);
  chain(t + 15.6, "invalid", [['title=""', "제목을 비우고 저장을 누른다"], ["MemoForm", "제목은 필수 입력값입니다.", "rd"], ["422 form.html", "저장 없음, 쓰던 내용은 그대로"]], true);
  return settle(root, 6, "새로고침해도 메모는 4건", "PRG, 404", t + 20);
}

