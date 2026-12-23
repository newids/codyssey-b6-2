/* 5~7단계와 결과: 템플릿, PRG·404·검증, 테스트, 완성된 앱 */
function templateScene(t) {
  const root = scene(t, "5단계. 템플릿", [[0, "base.html의 머리 부분을 모든 화면이 함께 쓴다"], [4, "입력칸의 name이 함수의 파라미터 이름과 같아야 값이 도착한다"], [9, "삭제는 링크(GET)가 아니라 POST 버튼으로 보낸다"]]);
  const W = 460, HEAD = Math.round(W * 0.067);
  const first = ["list", "detail", "new"].map((name, index) => {
    const x = 100 + index * 500;
    const body = shot(root, name, x, 420, W);
    enter(body, t + 1.5 + index * 0.12, { y: 120 });
    const head = add(root, "mask", { x: x + 2, y: 422, w: W - 4, h: HEAD }, `<img src="shots/${name}.png" alt="" style="left:0;top:0;width:${W - 4}px">`);
    head.style.zIndex = 2;
    head.style.outline = "4px solid var(--blue)";
    // 하나로 겹쳐 있던 머리가 세 화면으로 갈라진다
    tl.fromTo(head, { opacity: 0, x: 600 - x, y: -110, scale: 1.4 }, { opacity: 1, duration: 0.4 }, t + 0.4);
    tl.to(head, { x: 0, y: 0, scale: 1, duration: 0.8, ease: "power4.inOut" }, t + 1.4);
    return [body, head];
  }).flat();
  const label = text(root, 100, 760, 30, '<span class="mono">{% extends "base.html" %}</span>');
  enter(label, t + 2.3);
  leave([...first, label], t + 3.7);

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
    return node;
  });
  tl.set([urls[1], screens[1], counts[1]], { opacity: 0 }, t);
  tl.to(counts[0], { opacity: 0, y: -80, duration: 0.3 }, t + 1.75);
  tl.fromTo(counts[1], { opacity: 0, y: 80 }, { opacity: 1, y: 0, duration: 0.4, immediateRender: false }, t + 1.85);
  tl.set([urls[0], screens[0]], { opacity: 0 }, t + 4.6);
  tl.set([urls[1], screens[1]], { opacity: 1 }, t + 4.6);
  tl.to([arrows[0], arrows[1], labels[0], labels[1]], { opacity: 0.18, duration: 0.3 }, t + 6);
  const key = add(part, "key mid", { x: 100, y: 800, w: 140, h: 120 }, "F5");
  enter(key, t + 5.9);
  [0, 1, 2].forEach((index) => {
    const at = t + 6.7 + index * 0.75;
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

function verifyScene(t) {
  const root = scene(t, "7단계. 검증", [[0, "자동 테스트를 돌리고, 실제 서버에 curl로 한 번 더 확인한다"]]);
  let order = 0;
  [["화면 요청", 11], ["서비스", 7], ["시연 재생기", 10]].forEach(([name, count], row) => {
    const y = 250 + row * 92;
    enter(text(root, 100, y + 14, 32, `<b>${name}</b>`), t + 0.4 + row * 0.15);
    for (let index = 0; index < count; index += 1, order += 1) {
      const cell = add(root, "", { x: 330 + index * 90, y, w: 76, h: 76 }, '<svg width="76" height="76" style="left:0;top:0"><path d="M22 39l11 11 21-23" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
      cell.style.cssText += "border-radius:14px;background:#1240e0";
      tl.fromTo(cell, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.3 }, t + 0.8 + order * 0.075);
    }
    enter(text(root, 1350, y + 10, 38, `<b>${count}개</b>`), t + 1.2 + order * 0.075, { x: -20 });
  });
  const term = add(root, "dark", { x: 100, y: 560, w: 1460, h: 410 });
  enter(term, t + 3.3);
  type(text(term, 40, 32, 28, '<span style="color:#8ea6ff">$</span> ./scripts/prg_check.sh', "mono"), t + 3.7, 0.6);
  [["POST /memos", "303  /memos/4?msg=created", "#ffd08a"], ["GET  /memos/4?msg=created", "200", "#a9bbff"], ["GET  3회 재요청", "메모 수 4 → 4", "#a9bbff"],
    ["POST /memos/4/delete", "303  /memos?msg=deleted", "#ffd08a"], ["GET  /memos/4", "404", "#ff9aa0"]].forEach(([request, answer, color], index) => {
    const at = t + 4.5 + index * 0.5, y = 100 + index * 58;
    enter(text(term, 40, y, 28, request, "mono"), at, { y: 14 }, { duration: 0.25 });
    enter(text(term, 660, y, 28, `<b style="color:${color}">${answer}</b>`, "mono"), at + 0.2, { x: -24 }, { duration: 0.25 });
  });
  return settle(root, 7, "테스트 28개 통과", "검증", t + 8.6);
}

function resultScene(t) {
  const root = add(stage, "scene");
  tl.set(root, { visibility: "visible" }, t);
  tl.set(slots, { opacity: 0 }, t);
  // 완성된 탑이 왼쪽 앞으로 나온다
  blocks.forEach((node, index) => {
    const w = 400, h = 100, gap = 8;
    tl.to(node, { left: 100, top: 976 - (index + 1) * h - index * gap, width: w, height: h, duration: 0.8, ease: "power4.inOut" }, t + 0.2 + (7 - index) * 0.04);
    tl.to(node.lastChild, { fontSize: 38, duration: 0.8, ease: "power4.inOut" }, t + 0.2 + (7 - index) * 0.04);
  });
  const operations = [["filled", "등록"], ["list", "목록"], ["detail", "상세"], ["edit", "수정"], ["deleted", "삭제"]];
  const beat = 1.35, first = t + 1.3;
  operations.forEach(([name, label], index) => {
    const at = first + index * beat;
    const view = shot(root, name, 580, 116, 1240);
    view.style.zIndex = index;
    tl.fromTo(view, { opacity: 0, y: 70 }, { opacity: 1, y: 0, duration: 0.45 }, at);
    const word = add(root, "mid", { x: 580 + index * 252, y: 934, w: 232, h: 84 }, `<b style="font-size:40px">${label}</b>`);
    word.style.borderRadius = "14px";
    tl.fromTo(word, { backgroundColor: "#ffffff", color: "#525c7a", opacity: 0 }, { opacity: 1, duration: 0.3 }, first - 0.3 + index * 0.05);
    tl.to(word, { backgroundColor: "#1240e0", color: "#ffffff", duration: 0.2 }, at);
  });
  const end = first + operations.length * beat + 0.3;
  const finale = add(stage, "", { x: 0, y: 0, w: 1920, h: 1080 });
  finale.style.cssText += "background:#1240e0;z-index:9;color:#fff";
  tl.fromTo(finale, { clipPath: "inset(112px 1420px 104px 100px round 18px)", visibility: "hidden" }, { clipPath: "inset(0px 0px 0px 0px round 0px)", visibility: "visible", duration: 0.8, ease: "power4.inOut" }, end);
  const mask = add(finale, "mask", { x: 130, y: 330, w: 1700, h: 230 });
  const title = text(mask, 0, 0, 180, "메모 앱 완성");
  Object.assign(title.style, { fontWeight: 700, letterSpacing: "-.03em", lineHeight: "230px" });
  tl.fromTo(title, { y: 240 }, { y: 0, duration: 0.9, ease: "power4.out" }, end + 0.6);
  enter(text(finale, 140, 610, 44, "등록, 목록, 상세, 수정, 삭제 동작"), end + 1, { y: 24 });
  enter(text(finale, 140, 684, 44, "테스트 28개 통과, 제출 체크리스트 10개 완료"), end + 1.15, { y: 24 });
  tl.set({}, {}, end + 5);
}

const chapters = [];
[domainScene, setupScene, databaseScene, modelScene, layerScene, templateScene, requestScene, verifyScene, resultScene]
  .reduce((at, build) => { chapters.push(at); return build(at); }, openingScene());
