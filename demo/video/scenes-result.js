/* 7단계와 결과: 테스트 집계, 완성된 앱 */

/* 문장의 앞은 그대로 두고 끝말만 원통처럼 굴린다. 멈춘 말만 파랗게 물든다 */
function wordRoll(root, t) {
  const ROW = 88, TURN = 0.55, turns = [2, 3.4, 4.7], groups = [11, 7, 10];
  const words = ["화면 요청 11개", "서비스 7개", "시연 재생기 10개", "모두 28개"];
  const size = "font-size:64px;font-weight:700;letter-spacing:-.02em;line-height:88px;white-space:nowrap";
  const stem = add(root, "", { x: 100, y: 304, w: 470, h: ROW }, "통과한 테스트는");
  stem.style.cssText += size;
  enter(stem, t + 0.3, { y: 24 });
  const barrel = add(root, "mask", { x: 580, y: 304 - ROW, w: 900, h: ROW * 3 });
  enter(barrel, t + 0.3, { y: 24 });
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  defs.innerHTML = words.map((_, index) => `<filter id="roll${index}" x="-5%" y="-40%" width="110%" height="180%"><feGaussianBlur stdDeviation="0 0"/></filter>`).join("");
  barrel.append(defs);
  const rows = words.map((word, index) => {
    const row = add(barrel, "", { x: 0, y: ROW, w: 900, h: ROW }, word);
    row.style.cssText += `${size};filter:url(#roll${index})`;
    return { row, blur: defs.querySelector(`#roll${index} feGaussianBlur`) };
  });
  const tint = gsap.utils.interpolate("#525c7a", "#1240e0");
  const turnAt = (time) => turns.reduce((sum, start) => { const p = seg(time, start, TURN); return sum + 0.7 * outQuint(p) + 0.3 * outBack(p); }, 0);
  drive(t, 6, (time) => {
    const p = turnAt(time), speed = Math.min(5, Math.abs(turnAt(time + FRAME) - p) * 14);
    rows.forEach(({ row, blur }, index) => {
      const far = Math.abs(index - p);
      row.style.transform = `translateY(${(index - p) * ROW}px)`;
      const rest = 1 - seg(time, 5.6, 0.4); // 결론만 남긴다
      row.style.opacity = far < 1 ? Math.max(0, 1 - (1 - 0.3 * rest) * far) : Math.max(0, 0.3 - 0.3 * (far - 1)) * rest;
      row.style.color = tint(clamp01(1 - 2.4 * far));
      blur.setAttribute("stdDeviation", `0 ${(Math.min(1, far) * 4 + speed).toFixed(2)}`);
    });
  });
  turns.forEach((at, index) => cue("link", t + at, { step: index }));
  cue("success", t + 5);
  const cells = groups.flatMap((count, group) => [...Array(count).keys()].map((index) => {
    const x = 100 + (groups.slice(0, group).reduce((sum, n) => sum + n, 0) + index) * 51 + group * 20;
    const cell = add(root, "", { x, y: 494, w: 43, h: 43 }, '<svg width="43" height="43" viewBox="0 0 76 76" style="left:0;top:0"><path d="M22 39l11 11 21-23" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    cell.style.cssText += "border-radius:10px;background:#1240e0";
    cue("tick", t + [0.8, 2.35, 3.75][group] + index * 0.07, { step: group });
    tl.fromTo(cell, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.3 }, t + [0.8, 2.35, 3.75][group] + index * 0.07);
    return cell;
  }));
  tl.to(cells, { y: -12, duration: 0.14, stagger: 0.012, ease: "power2.out" }, t + 5);
  tl.to(cells, { y: 0, duration: 0.22, stagger: 0.012, ease: "power2.in" }, t + 5.14);
}

function verifyScene(t) {
  const root = scene(t, "7단계. 검증", [[0, "자동 테스트를 돌리고, 실제 서버에 curl로 한 번 더 확인한다"]]);
  wordRoll(root, t);
  const term = add(root, "dark", { x: 100, y: 580, w: 1460, h: 400 });
  enter(term, t + 0.4);
  const suite = [["tests.test_memo_routes", 11, 0.8], ["tests.test_memo_service", 7, 2.2], ["tests.test_motion", 10, 3.6], ["discover -s tests -t .", 28, 4.8]].flatMap(([target, count, at], index) => {
    const y = 40 + index * 66;
    const line = [text(term, 40, y, 28, `<span style="color:#8ea6ff">$</span> python -m unittest ${target}`, "mono"), text(term, 900, y, 28, `<b style="color:#a9bbff">Ran ${count} tests  OK</b>`, "mono")];
    enter(line[0], t + at - 0.2, { y: 14 }, { duration: 0.25 });
    enter(line[1], t + at + 0.3, { x: -24 }, { duration: 0.25 });
    return line;
  });
  leave(suite, t + 5.85);
  type(text(term, 40, 32, 28, '<span style="color:#8ea6ff">$</span> ./scripts/prg_check.sh', "mono"), t + 6.2, 0.6);
  [["POST /memos", "303  /memos/4?msg=created", "#ffd08a"], ["GET  /memos/4?msg=created", "200", "#a9bbff"], ["GET  3회 재요청", "메모 수 4 → 4", "#a9bbff"],
    ["POST /memos/4/delete", "303  /memos?msg=deleted", "#ffd08a"], ["GET  /memos/4", "404", "#ff9aa0"]].forEach(([request, answer, color], index) => {
    const at = t + 7 + index * 0.5, y = 100 + index * 58;
    cue("pop", at + 0.2, { step: index });
    enter(text(term, 40, y, 28, request, "mono"), at, { y: 14 }, { duration: 0.25 });
    enter(text(term, 660, y, 28, `<b style="color:${color}">${answer}</b>`, "mono"), at + 0.2, { x: -24 }, { duration: 0.25 });
  });
  return settle(root, 7, "테스트 28개 통과", "검증", t + 11);
}

/* 왼쪽은 실제 화면이 한 칸씩 넘어가는 필름, 오른쪽은 동사만 바뀌는 문장 */
const OPERATIONS = [["filled", "쓴다", "POST /memos"], ["list", "모아 본다", "GET /memos"], ["detail", "읽는다", "GET /memos/{id}"],
  ["edit", "고친다", "POST /memos/{id}/edit"], ["deleted", "지운다", "POST /memos/{id}/delete"]];
const FILM = { x: 100, w: 940, h: 602, pitch: 692, top: 239 };

function filmstrip(root, at, beat) {
  const TURN = 18 * FRAME, LINE = 176;
  const cards = OPERATIONS.map(([name]) => {
    const card = shot(root, name, FILM.x, FILM.top, FILM.w);
    card.style.border = "0";
    return card;
  });
  const lead = add(root, "", { x: 1064, y: 538, w: 84, h: 4 }, '<div style="left:-12px;top:-6px;width:16px;height:16px;border-radius:50%;background:#8ea6ff"></div>');
  Object.assign(lead.style, { background: "#8ea6ff", transformOrigin: "0 50%" });
  const big = `font-size:148px;font-weight:700;letter-spacing:-.03em;line-height:${LINE}px;white-space:pre`;
  add(root, "", { x: 1180, y: 540 - LINE, w: 700, h: LINE }, "메모를").style.cssText += `${big};color:#8f9bc4`;
  const numbers = OPERATIONS.map((_, index) => text(root, 1186, 318, 32, `<b style="color:#8ea6ff">0${index + 1}</b> / 05`, "mono"));
  const notes = OPERATIONS.map(([, , route]) => text(root, 1186, 742, 32, route, "mono"));
  [...numbers, ...notes].forEach((node) => { node.style.color = "#c9d3f7"; });
  const mask = add(root, "mask", { x: 1180, y: 540, w: 720, h: LINE });
  const verbs = OPERATIONS.map(([, verb]) => {
    const node = add(mask, "", { x: 0, y: 0, w: 720, h: LINE }, [...`${verb}`].map((letter) => `<span class="glyph">${letter}</span>`).join(""));
    node.style.cssText += big;
    return { node, letters: [...node.children] };
  });
  const rise = bezier(0.16, 1, 0.3, 1);
  drive(at, OPERATIONS.length * beat, (time) => {
    const cutAt = (index) => index * beat;
    // 말이 바뀌는 순간에만 정확히 한 칸 움직이고, 그 밖에는 멈춰 있다
    const turnAt = (when) => OPERATIONS.reduce((sum, _, index) => (index ? sum + easeSwift(seg(when, cutAt(index) - 6 * FRAME, TURN)) : 0), 0);
    const p = turnAt(time), speed = Math.abs(turnAt(time + FRAME) - p);
    cards.forEach((card, index) => {
      const far = Math.min(1, Math.abs(index - p));
      card.style.transform = `translateY(${(index - p) * FILM.pitch}px) scale(${1 - 0.06 * far})`;
      card.style.filter = `brightness(${1 - 0.68 * far}) blur(${3 * far + Math.min(4, speed * 16)}px)`;
    });
    const near = Math.min(...OPERATIONS.slice(1).map((_, index) => {
      const local = time - cutAt(index + 1) + 6 * FRAME;
      return local < 0 ? 1 : local < 16 * FRAME ? 1 - outCubic(seg(local, 0, 6 * FRAME)) : outCubic(seg(local, 16 * FRAME, 16 * FRAME));
    }));
    lead.style.transform = `scaleX(${Math.min(near, outCubic(seg(time, 0.3, 0.5)))})`;
    lead.style.opacity = near > 0.02 ? 1 : 0;
    verbs.forEach(({ node, letters }, index) => {
      const local = time - cutAt(index), out = index === verbs.length - 1 ? 0 : seg(time, cutAt(index + 1), 8 * FRAME) ** 2;
      const grey = index === verbs.length - 1 ? 0 : seg(time, cutAt(index + 1) - 8 * FRAME, 8 * FRAME);
      node.style.color = `rgba(255,255,255,${1 - 0.55 * grey})`;
      letters.forEach((letter, order) => {
        const up = rise(seg(local, (7 + order * 1.2) * FRAME, 16 * FRAME));
        letter.style.transform = `translateY(${(1 - up) * LINE * 1.05 - out * LINE * 1.05}px)`;
      });
      const isOn = seg(local, 0.2, 0.2) * (index === verbs.length - 1 ? 1 : 1 - seg(time, cutAt(index + 1) - 0.05, 0.15));
      numbers[index].style.opacity = isOn;
      notes[index].style.opacity = isOn;
    });
  });
}

function resultScene(t) {
  const root = add(stage, "scene film");
  // 쌓은 여덟 단계가 화면을 가득 채웠다가 걷히면 완성된 앱이 나온다
  blocks.forEach((node, index) => {
    const order = (7 - index) * 0.04, side = index % 2 ? 1 : -1;
    tl.to(node, { left: 0, top: (7 - index) * 135, width: 1920, height: 136, borderRadius: 0, duration: 0.8, ease: "power4.inOut" }, t + 0.2 + order);
    tl.fromTo(node, { clipPath: "inset(0% 0% 0% 0% round 18px)" }, { clipPath: "inset(0% 0% 0% 0% round 0px)", duration: 0.8, immediateRender: false }, t + 0.2 + order);
    tl.to(node.lastChild, { fontSize: 60, duration: 0.8, ease: "power4.inOut" }, t + 0.2 + order);
    tl.to(node, { x: side * 1930, duration: 0.7, ease: "power4.inOut" }, t + 2.1 + order);
  });
  cue("whoosh", t + 0.3);
  cue("whoosh", t + 2.2);
  tl.set(root, { visibility: "visible" }, t + 1.5);
  tl.set(slots, { opacity: 0 }, t + 1.5);
  const BEAT = 1.6, start = t + 2.5, end = start + OPERATIONS.length * BEAT + 0.2;
  filmstrip(root, start, BEAT);
  OPERATIONS.forEach((_, index) => cue("cut", start + index * BEAT, { step: index }));
  cue("whoosh", end + 0.35);
  cue("finale", end + 0.85);
  const finale = add(stage, "", { x: 0, y: 0, w: 1920, h: 1080 });
  finale.style.cssText += "background:#1240e0;z-index:9;color:#fff";
  const { x, w, h, top } = FILM;
  tl.fromTo(finale, { clipPath: `inset(${top + h / 2}px ${1920 - x - w}px ${1080 - top - h / 2}px ${x}px round 14px)`, visibility: "hidden" },
    { clipPath: `inset(${top}px ${1920 - x - w}px ${1080 - top - h}px ${x}px round 14px)`, visibility: "visible", duration: 0.35, ease: "power3.in" }, end);
  tl.to(finale, { clipPath: "inset(0px 0px 0px 0px round 0px)", duration: 0.7, ease: "power4.inOut" }, end + 0.35);
  const mask = add(finale, "mask", { x: 130, y: 330, w: 1700, h: 230 });
  const title = text(mask, 0, 0, 180, "메모 앱 완성");
  Object.assign(title.style, { fontWeight: 700, letterSpacing: "-.03em", lineHeight: "230px" });
  tl.fromTo(title, { y: 240 }, { y: 0, duration: 0.9, ease: "power4.out" }, end + 0.85);
  enter(text(finale, 140, 610, 44, "등록, 목록, 상세, 수정, 삭제 동작"), end + 1.25, { y: 24 });
  enter(text(finale, 140, 684, 44, "테스트 28개 통과, 제출 체크리스트 10개 완료"), end + 1.4, { y: 24 });
  tl.set({}, {}, end + 5);
}

const chapters = [];
[domainScene, setupScene, databaseScene, modelScene, layerScene, templateScene, requestScene, verifyScene, resultScene]
  .reduce((at, build) => { chapters.push(at); return build(at); }, openingScene());
