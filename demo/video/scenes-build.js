/* 2~4단계: DB 연결, 모델, 레이어 */

/* 책상 위 카드를 한 장씩 들어 올린다. 그림자는 책상에 남아 커지고 옅어진다. 마지막 장은 restAt 까지 들고 있는다 */
function partsDesk(root, parts, liftAt, restAt) {
  const W = 344, H = 316, GAP = 28, UP = 0.35, HOLD = 0.45, DOWN = 8 * FRAME;
  const view = add(root, "", { x: 100, y: 264, w: 1460, h: H });
  Object.assign(view.style, { perspective: "2600px", perspectiveOrigin: "50% 30%" });
  const desk = add(view, "deep", { x: 0, y: 0, w: 1460, h: H });
  const cards = parts.map(([name, code, job], index) => {
    const spot = { x: index * (W + GAP), y: 0, w: W, h: H };
    const [ambient, contact] = [0, 1].map(() => add(desk, "shade", spot));
    const card = add(desk, "box", spot, `<div class="mono" style="left:26px;top:22px;font-size:34px;font-weight:600">${name}</div>
      <div class="mono" style="left:26px;top:82px;font-size:24px;line-height:1.5;color:var(--mute)">${code}</div><div style="left:26px;bottom:22px;font-size:28px;white-space:nowrap">${job}</div>`);
    return { ambient, contact, card };
  });
  const last = parts.length - 1, land = UP + HOLD + DOWN;
  const tiltAt = (time) => 1 - smooth(seg(time, restAt, 0.25)); // 끝나면 책상도 평평해진다
  const liftOf = (index, time) => {
    const local = time - liftAt(index);
    if (index === last) return outBack(seg(local, 0, 0.55)) * tiltAt(time);
    if (local < UP) return outBack(seg(local, 0, UP));
    return 1 - seg(local, UP + HOLD, DOWN) ** 3;
  };
  const squash = (index, time) => {
    const local = time - liftAt(index) - land;
    return index === last || local < 0 ? 0 : 0.012 * (1 - seg(local, 2 * FRAME, 5 * FRAME));
  };
  return (at, duration) => drive(at, duration, (time) => {
    const lifts = cards.map((_, index) => liftOf(index, time));
    desk.style.transform = `rotateX(${mix(24, 18, smooth(seg(time, 0, 5))) * tiltAt(time)}deg)`;
    cards.forEach(({ ambient, contact, card }, index) => {
      const lift = lifts[index], other = Math.max(...lifts.filter((_, at2) => at2 !== index));
      card.style.transform = `translateZ(${2 + 96 * lift}px) scale(${1 + 0.05 * lift - squash(index, time)})`;
      card.style.backgroundColor = `rgb(${[255, 255, 255].map((c, k) => Math.round(mix(c, [226, 232, 250][k], clamp01(other) * (1 - clamp01(lift)) * 0.8))).join()})`;
      card.style.borderColor = lift > 0.5 ? "#1240e0" : "#b9c5f0";
      ambient.style.cssText += `;opacity:${(0.09 + 0.13 * lift) * tiltAt(time)};filter:blur(${14 + 40 * lift}px);transform:translate3d(${10 + 40 * lift}px,${16 + 60 * lift}px,.5px) scale(${1 + 0.06 * lift})`;
      contact.style.cssText += `;opacity:${(0.3 - 0.17 * lift) * tiltAt(time)};filter:blur(${3 + 22 * lift}px);transform:translate3d(${2 + 18 * lift}px,${4 + 36 * lift}px,1px)`;
    });
  });
}

function databaseScene(t) {
  const FIRST = 0.9, EACH = 1.25, FLOW = 5.7;
  const root = scene(t, "2단계. DB 연결", [[0, "app/database.py에 네 가지를 차례로 만든다"], [FLOW, "요청이 올 때마다 세션을 열고, 끝나면 반드시 닫는다"]]);
  const parts = [["engine", 'create_engine(\n  "sqlite:///\n  .../database.db")', "DB 파일과 연결"], ["SessionLocal", "sessionmaker(\n  bind=engine)", "세션을 만드는 공장"],
    ["Base", "class Base(\n  DeclarativeBase)", "모델이 등록될 자리"], ["get_db()", "yield db\nfinally:\n  db.close()", "세션을 빌려주고 회수"]];
  parts.forEach((_, index) => cue("pop", t + FIRST + index * EACH + 0.1, { step: index }));
  partsDesk(root, parts, (index) => FIRST + index * EACH, FLOW + 3.9)(t, FLOW + 4.2);
  const [line] = wire(root, [{ d: "M400 790 H1240", width: 6 }]);
  const app = add(root, "dark mid", { x: 100, y: 690, w: 300, h: 200 }, '<b style="font-size:36px">FastAPI</b>');
  const db = add(root, "", { x: 1240, y: 650, w: 320, h: 300 }, `<svg width="320" height="300" style="left:0;top:0"><path d="M4 50v200c0 25 70 46 156 46s156-21 156-46V50" fill="#1240e0"/><ellipse cx="160" cy="50" rx="156" ry="46" fill="#5577f5"/></svg>
    <div class="mid mono" style="inset:80px 0 0;color:#fff;font-size:30px;font-weight:600">database.db</div>`);
  enter(app, t + 0.5);
  enter(db, t + FIRST + 0.1);
  draw(line, t + FIRST + 0.4, 0.6);
  [0, 1, 2].forEach((index) => {
    const at = t + FLOW + 0.1 + index * 1.3;
    cue("link", at + 0.15, { step: 2 });
    cue("link", at + 0.6, { step: 0 });
    const session = add(root, "pill bl mid", { x: 600, y: 735, w: 440, h: 110 }, `<span style="font-size:32px">세션 ${index + 1}</span>`);
    session.style.border = "4px solid var(--blue)";
    tl.fromTo(session, { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.2 }, at);
    const dot = add(root, "pill am mid", { x: 330, y: 756, w: 150, h: 68 }, `<span style="font-size:27px">요청 ${index + 1}</span>`);
    tl.fromTo(dot, { opacity: 0, x: 0 }, { opacity: 1, duration: 0.1 }, at + 0.1);
    tl.to(dot, { x: 860, duration: 0.42, ease: "power2.inOut" }, at + 0.15);
    tl.to(dot, { x: 0, duration: 0.42, ease: "power2.inOut" }, at + 0.6);
    tl.to(dot, { opacity: 0, duration: 0.1 }, at + 1);
    tl.to(session, { scaleX: 0, opacity: 0, duration: 0.2, ease: "power2.in" }, at + 1.02);
  });
  return settle(root, 2, "요청 1건에 세션 1개", "DB 연결", t + FLOW + 4.2);
}

function modelScene(t) {
  const root = scene(t, "3단계. 모델", [[0, "파이썬 클래스 하나가 테이블 하나와 짝을 이룬다"], [3, "앱이 시작될 때 create_all이 테이블을 만든다"], [6.2, "inspect_db.py로 만들어진 테이블을 확인한다"]]);
  const code = add(root, "dark", { x: 100, y: 250, w: 660, h: 540 });
  enter(code, t + 0.2);
  type(text(code, 32, 24, 30, "<b>class Memo(Base):</b>", "mono"), t + 0.5, 0.4);
  const table = add(root, "box", { x: 900, y: 250, w: 660, h: 540 });
  const head = add(table, "bl", { x: 0, y: 0, w: 656, h: 82 }, '<div class="mono" style="left:30px;top:20px;font-size:30px;font-weight:600">memos</div>');
  head.style.borderRadius = "16px 16px 0 0";
  tl.fromTo(table, { opacity: 0, clipPath: "inset(0 0 85% 0)" }, { opacity: 1, clipPath: "inset(0 0 0% 0)", duration: 0.8 }, t + 3.7);
  const call = add(root, "fill mid", { x: 100, y: 820, w: 660, h: 84 }, '<b class="mono" style="font-size:27px">Base.metadata.create_all(engine)</b>');
  enter(call, t + 3);
  cue("key", t + 3.1);
  cue("rise", t + 3.7);
  [["id", "int", "INTEGER, PK"], ["title", "str", "VARCHAR(100)"], ["content", "str", "TEXT"], ["is_pinned", "bool", "BOOLEAN"],
    ["created_at", "datetime", "DATETIME"], ["updated_at", "datetime", "DATETIME"]].forEach(([name, kind, column], index) => {
    const y = 350 + index * 70;
    type(text(root, 170, y, 28, `<span style="color:#fff">${name}: <span style="color:#a9bbff">Mapped[${kind}]</span></span>`, "mono"), t + 0.9 + index * 0.27, 0.35);
    cue("pop", t + 4.5 + index * 0.12, { step: index });
    const token = text(root, 930, y, 28, `<b>${name}</b>`, "mono");
    tl.fromTo(token, { x: -760, opacity: 0, color: "#ffffff" }, { x: 0, opacity: 1, color: "#0b1020", duration: 0.8, ease: "power3.inOut" }, t + 3.9 + index * 0.12);
    enter(text(root, 1250, y, 28, column, "mono"), t + 4.8 + index * 0.12, { x: -20 }, { duration: 0.3 });
  });
  const file = add(root, "dark row", { x: 900, y: 820, w: 660, h: 84 }, '<b class="mono" style="font-size:27px;padding-left:30px">database.db  12,288 bytes</b>');
  enter(file, t + 6.2);
  return settle(root, 3, "memos 테이블 생성", "모델", t + 8.2);
}

function layerScene(t) {
  const root = scene(t, "4단계. 레이어 쌓기", [[0, "아래에서 위로 쌓고, 각 층은 자기 일만 안다"], [6.6, "요청은 위에서 아래로, 결과는 아래에서 위로 흐른다"]]);
  const base = add(root, "dark row", { x: 100, y: 900, w: 960, h: 76 }, '<b style="font-size:29px;padding-left:32px">Memo 모델과 database.db</b>');
  enter(base, t + 0.2);
  const FLY = 22 * FRAME, FIRST = 1, EACH = 0.95, flyEase = bezier(0.45, 0.05, 0.25, 1.12);
  const hitAt = (index) => FIRST + index * EACH + FLY;
  const files = [["①", "memo_repository.py", "조회, 저장, 삭제", ["HTTP", "화면"]], ["②", "schemas/memo.py", "입력 검증, 출력 DTO", ["DB"]],
    ["③", "memo_service.py", "없는 메모 판단, 변환", ["HTTP", "SQL"]], ["④", "dependencies.py", "세션부터 서비스까지 조립", []],
    ["⑤", "routers/memos.py", "폼 받기, 화면과 303", ["SQL"]]];
  const pit = add(root, "mask", { x: 40, y: 216, w: 1050, h: 770 }); // 제목 아래에서만 떨어지게 가린다
  const slabs = files.map(([number, file, job, unknown], index) => {
    const y = 774 - index * 124;
    const slab = add(pit, "box row", { x: 60, y: y - 216, w: 960, h: 112 },
      `<span style="font-size:38px;width:86px;padding-left:30px;color:var(--blue)">${number}</span><b class="mono" style="font-size:30px;width:440px"><mark>${file}</mark></b><span style="font-size:29px">${job}</span>`);
    cue("hit", t + hitAt(index), { step: index });
    unknown.forEach((word, position) => {
      const token = add(root, "pill rd mid", { x: 1110 + position * 170, y: y + 24, w: 150, h: 64 }, `<span style="font-size:29px">${word}</span>`);
      enter(token, t + hitAt(index) + 0.2, { x: -50 }, { duration: 0.35 });
    });
    return slab;
  });
  // 한 장이 떨어질 때마다 이미 쌓인 층이 눌렸다 돌아오고, 숫자가 한 칸 오른다
  const counter = add(root, "row", { x: 1110, y: 60, w: 450, h: 130 }, `<span style="font-size:32px;margin-right:24px">쌓은 층</span><span class="digits"><span>${[0, 1, 2, 3, 4, 5].map((n) => `<b>${n}</b>`).join("")}</span></span>`);
  const digits = counter.querySelector(".digits > span"), rollEase = bezier(0.25, 0.8, 0.25, 1);
  const glaze = add(root, "mask", { x: 100, y: 278, w: 960, h: 698 }, '<div class="glaze"></div>');
  drive(t, 7, (time) => {
    slabs.forEach((slab, index) => {
      const p = flyEase(seg(time, hitAt(index) - FLY, FLY)), air = Math.max(0, 1 - p);
      const press = slabs.reduce((sum, _, later) => later <= index ? sum : Math.max(sum, Math.sin(Math.PI * seg(time, hitAt(later) - 3 * FRAME, 8 * FRAME))), 0);
      const drop = (index + 1) * 2.4 * press;
      slab.style.opacity = seg(time, hitAt(index) - FLY, 0.12);
      slab.style.transform = `translateY(${-620 * (1 - p) + drop}px) rotate(${(index % 2 ? 2 : -2) * air}deg) scale(${1 + 0.06 * air})`;
      slab.style.boxShadow = `0 ${2 + 50 * air}px ${4 + 60 * air}px -${8 * air}px rgba(11,16,32,${0.1 + 0.16 * Math.min(1, air * 6)})`;
      const mark = slab.querySelector("mark"), after = time - hitAt(index) - 3 * FRAME;
      mark.style.backgroundSize = `${100 * outCubic(seg(after, 0, 7 * FRAME))}% 100%`;
      mark.style.backgroundColor = "transparent";
      mark.style.setProperty("--tint", 1 - seg(after, 0.45, 0.3));
    });
    const count = slabs.reduce((sum, _, index) => sum + rollEase(seg(time, hitAt(index), 8 * FRAME)), 0);
    digits.style.transform = `translateY(${-count * 120}px)`;
    counter.style.opacity = mix(0, 1, seg(time, 0.4, 0.2));
    counter.style.transform = `scale(${mix(0.92, 1, outCubic(seg(time, 0.4, 0.3)))})`;
    const sweep = smooth(seg(time, hitAt(4) + 0.3, 0.6));
    glaze.firstChild.style.transform = `translateX(${mix(-500, 1200, sweep)}px) rotate(14deg)`;
  });
  enter(text(root, 1110, 226, 28, "모르는 것"), t + 1.9, { y: 14 });
  const stops = [slabs[4], slabs[2], slabs[0], base];
  const centers = [334, 582, 830, 938];
  const make = (label, tone) => add(root, `pill ${tone} mid`, { x: 1390, y: 300, w: 150, h: 68 }, `<b style="font-size:29px">${label}</b>`);
  const down = make("요청", "am"), up = make("결과", "bl");
  const lit = { borderColor: "#1240e0", backgroundColor: "#d5deff" }, plain = { borderColor: "#b9c5f0", backgroundColor: "#ffffff" };
  const travel = (node, order, at) => order.forEach((stop, step) => {
    const when = at + step * 0.42;
    if (step === 0) tl.fromTo(node, { opacity: 0, y: centers[stop] - 334 }, { opacity: 1, duration: 0.2, immediateRender: false }, when);
    else tl.to(node, { y: centers[stop] - 334, duration: 0.34, ease: "power2.inOut" }, when - 0.1);
    if (stop < 3) pulse(stops[stop], when + 0.1, lit, plain);
  });
  tl.set([down, up], { opacity: 0 }, t);
  [0, 1, 2, 3].forEach((step) => {
    cue("link", t + 6.85 + step * 0.42, { step: 3 - step });
    cue("link", t + 8.7 + step * 0.42, { step });
  });
  travel(down, [0, 1, 2, 3], t + 6.8);
  tl.to(down, { opacity: 0, duration: 0.15 }, t + 8.6);
  travel(up, [3, 2, 1, 0], t + 8.65);
  return settle(root, 4, "다섯 층이 하나로 연결", "레이어", t + 10.8);
}
