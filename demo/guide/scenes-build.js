/* 제목 + 0~4단계: 도메인, 환경, DB 연결, 모델, 레이어 */
function openingScene() {
  const cover = add(stage, "", {});
  cover.id = "cover";
  const words = ["메모 앱을", "처음부터 만든다"].map((line, index) => {
    const mask = add(cover, "mask", { x: 130, y: 300 + index * 190, w: 1700, h: 190 });
    const node = text(mask, 0, 0, 150, line);
    Object.assign(node.style, { color: "#fff", fontWeight: 700, letterSpacing: "-.03em", lineHeight: "190px" });
    return node;
  });
  const sub = text(cover, 140, 720, 40, "과제 수행 가이드, 0단계부터 7단계까지");
  sub.style.color = "#fff";
  tl.fromTo(words, { y: 200 }, { y: 0, duration: 0.9, stagger: 0.15, ease: "power4.out" }, 0.3);
  enter(sub, 1.1, { y: 24 });
  tl.to([...words, sub], { opacity: 0, duration: 0.25 }, 3.3);
  // 파란 화면이 그대로 줄어들어 첫 메모가 된다
  tl.to(cover, { left: 100, top: 270, right: 1260, bottom: 390, borderRadius: 18, duration: 0.8, ease: "power4.inOut" }, 3.4);
  tl.set(cover, { visibility: "hidden" }, 4.25);
  return 3.8;
}

function domainScene(t) {
  const root = scene(t, "0단계. 도메인 정하기", [[0, "관리할 대상은 메모 하나, 필드는 5개와 번호(PK)"], [5.2, "화면 흐름은 5개, 없는 메모를 위한 404 안내까지"]]);
  const card = add(root, "fill", { x: 100, y: 270, w: 560, h: 420 });
  tl.set(card, { opacity: 0 }, t);
  tl.set(card, { opacity: 1 }, t + 0.44);
  const memo = text(card, 44, 40, 46, "<b>오늘 배운 것 정리</b>");
  const body = text(card, 44, 130, 28, "라우터 → 서비스 → 저장소 → 템플릿\nPRG 패턴: POST 후 303 리다이렉트");
  body.style.lineHeight = 1.7;
  enter([memo, body], t + 0.5, { y: 20 }, { duration: 0.4 });
  const fields = [["id", "번호 (PK)", "1"], ["title", "제목", "오늘 배운 것 정리"], ["content", "내용", "라우터 → 서비스 → …"],
    ["is_pinned", "중요 표시", "아니요"], ["created_at", "작성일시", "2026-12-23 22:53"], ["updated_at", "수정일시", "2026-12-23 22:53"]];
  const rows = fields.map(([name, label, value], index) => {
    const row = add(root, "box row", { x: 720, y: 270 + index * 108, w: 840, h: 92 },
      `<b class="mono" style="font-size:34px;width:270px;padding-left:30px">${name}</b><span style="font-size:28px;width:180px;color:var(--mute)">${label}</span><span style="font-size:28px">${value}</span>`);
    enter(row, t + 1.3 + index * 0.28, { x: -480, y: 160 - index * 80, scale: 0.6 }, { duration: 0.7 });
    return row;
  });
  leave([card, ...rows], t + 4.9);
  [["home", "홈"], ["list", "목록"], ["detail", "상세"], ["new", "등록 폼"], ["edit", "수정 폼"], ["missing", "404 안내"]].forEach(([name, label], index) => {
    const x = 100 + (index % 3) * 500, y = 236 + Math.floor(index / 3) * 372;
    const at = t + 5.3 + index * 0.22;
    enter(shot(root, name, x, y, 460), at, { y: 60, scale: 0.92 });
    enter(text(root, x + 4, y + 304, 30, `<b>${label}</b>`), at + 0.1, { y: 20 });
  });
  return settle(root, 0, "메모 하나, 화면 여섯 장", "도메인", t + 8.6);
}

function setupScene(t) {
  const root = scene(t, "1단계. 환경 준비", [[0, "가상환경을 만들고 패키지 5개를 설치한다"], [5, "설치한 목록을 requirements.txt에 남긴다"]]);
  const term = add(root, "dark", { x: 100, y: 250, w: 1460, h: 260 });
  enter(term, t + 0.2);
  ["python3 -m venv .venv && source .venv/bin/activate", "pip install fastapi uvicorn sqlalchemy jinja2 python-multipart",
    'pip freeze | grep -iE "fastapi|uvicorn|sqlalchemy|jinja2|multipart" > requirements.txt'].forEach((line, index) => {
    type(text(term, 36, 36 + index * 66, 25, `<span style="color:#8ea6ff">$</span> ${line}`, "mono"), t + [0.6, 1.7, 5][index], [0.8, 1, 1.1][index]);
  });
  const file = add(root, "box", { x: 100, y: 570, w: 1460, h: 250 });
  const name = text(file, 24, 18, 28, "requirements.txt", "mono");
  name.style.fontWeight = 600;
  [["fastapi", "요청 처리"], ["uvicorn", "서버 실행"], ["sqlalchemy", "DB 연결"], ["jinja2", "화면 만들기"], ["python-multipart", "폼 읽기"]].forEach(([pkg, role], index) => {
    const x = 120 + index * 286;
    const block = add(root, "fill mid", { x, y: 640, w: 276, h: 96 }, `<b class="mono" style="font-size:26px">${pkg}</b>`);
    tl.fromTo(block, { opacity: 0, y: -330, scaleX: 0.7 }, { opacity: 1, y: 0, scaleX: 1, duration: 0.55, ease: "power4.in" }, t + 2.7 + index * 0.17);
    enter(add(root, "mid", { x, y: 748, w: 276, h: 44 }, `<span style="font-size:28px">${role}</span>`), t + 3.5 + index * 0.17, { y: -14 });
  });
  tl.fromTo(file, { opacity: 0, scale: 1.05 }, { opacity: 1, scale: 1 }, t + 6.1);
  enter(text(root, 100, 864, 36, "확인  <b>Python 3.13.5</b> (3.10 이상), <b>패키지 5개</b>"), t + 6.7, { y: 24 });
  return settle(root, 1, "실행 환경 준비 완료", "환경", t + 8.4);
}

function databaseScene(t) {
  const root = scene(t, "2단계. DB 연결", [[0, "app/database.py에 네 가지를 차례로 만든다"], [4.6, "요청이 올 때마다 세션을 열고, 끝나면 반드시 닫는다"]]);
  const codes = [["engine", 'create_engine("sqlite:///.../database.db")'], ["SessionLocal", "sessionmaker(bind=engine)"],
    ["Base", "class Base(DeclarativeBase)"], ["get_db()", "yield db → finally: db.close()"]].map(([name, code], index) => {
    const cell = add(root, "box", { x: 100 + (index % 2) * 740, y: 250 + Math.floor(index / 2) * 132, w: 720, h: 116 },
      `<div class="mono" style="left:24px;top:14px;font-size:30px;font-weight:600">${name}</div><div class="mono" style="left:24px;top:62px;font-size:24px;color:var(--mute)">${code}</div>`);
    enter(cell, t + 0.4 + index * 1);
    return cell;
  });
  const [line] = wire(root, [{ d: "M400 760 H1240", width: 6 }]);
  const app = add(root, "dark mid", { x: 100, y: 660, w: 300, h: 200 }, '<b style="font-size:36px">FastAPI</b>');
  const db = add(root, "", { x: 1240, y: 610, w: 320, h: 300 }, `<svg width="320" height="300" style="left:0;top:0"><path d="M4 50v200c0 25 70 46 156 46s156-21 156-46V50" fill="#1240e0"/><ellipse cx="160" cy="50" rx="156" ry="46" fill="#5577f5"/></svg>
    <div class="mid mono" style="inset:80px 0 0;color:#fff;font-size:30px;font-weight:600">database.db</div>`);
  enter([app, db], t + 0.6);
  draw(line, t + 0.9, 0.7);
  const base = enter(add(root, "mid", { x: 1200, y: 920, w: 400, h: 50 }, '<span style="font-size:27px">Base: 모델이 등록될 자리</span>'), t + 2.5, { y: 16 });
  const factory = add(root, "mid", { x: 620, y: 600, w: 400, h: 50 }, '<span style="font-size:27px">SessionLocal이 세션을 만든다</span>');
  enter(factory, t + 1.6, { y: 16 });
  [0, 1, 2].forEach((index) => {
    const at = t + 4.7 + index * 1.55;
    const session = add(root, "pill bl mid", { x: 600, y: 705, w: 440, h: 110 }, `<span style="font-size:32px">세션 ${index + 1}</span>`);
    session.style.border = "4px solid var(--blue)";
    tl.fromTo(session, { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.25 }, at);
    const dot = add(root, "pill am mid", { x: 330, y: 726, w: 150, h: 68 }, `<span style="font-size:27px">요청 ${index + 1}</span>`);
    tl.fromTo(dot, { opacity: 0, x: 0 }, { opacity: 1, duration: 0.1 }, at + 0.1);
    tl.to(dot, { x: 860, duration: 0.45, ease: "power2.inOut" }, at + 0.2);
    tl.to(dot, { x: 0, duration: 0.45, ease: "power2.inOut" }, at + 0.7);
    tl.to(dot, { opacity: 0, duration: 0.1 }, at + 1.15);
    tl.to(session, { scaleX: 0, opacity: 0, duration: 0.25, ease: "power2.in" }, at + 1.15);
    pulse(codes[3], at, { backgroundColor: "#d5deff", borderColor: "#1240e0" }, { backgroundColor: "#fff", borderColor: "#b9c5f0" });
  });
  return settle(root, 2, "요청 1건에 세션 1개", "DB 연결", t + 9.5);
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
  [["id", "int", "INTEGER, PK"], ["title", "str", "VARCHAR(100)"], ["content", "str", "TEXT"], ["is_pinned", "bool", "BOOLEAN"],
    ["created_at", "datetime", "DATETIME"], ["updated_at", "datetime", "DATETIME"]].forEach(([name, kind, column], index) => {
    const y = 350 + index * 70;
    type(text(root, 170, y, 28, `<span style="color:#fff">${name}: <span style="color:#a9bbff">Mapped[${kind}]</span></span>`, "mono"), t + 0.9 + index * 0.27, 0.35);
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
  const slabs = [["①", "memo_repository.py", "조회, 저장, 삭제", ["HTTP", "화면"]], ["②", "schemas/memo.py", "입력 검증, 출력 DTO", ["DB"]],
    ["③", "memo_service.py", "없는 메모 판단, 변환", ["HTTP", "SQL"]], ["④", "dependencies.py", "세션부터 서비스까지 조립", []],
    ["⑤", "routers/memos.py", "폼 받기, 화면과 303", ["SQL"]]].map(([number, file, job, unknown], index) => {
    const y = 774 - index * 124, at = t + 0.8 + index * 1;
    const slab = add(root, "box row", { x: 100, y, w: 960, h: 112 },
      `<span style="font-size:38px;width:86px;padding-left:30px;color:var(--blue)">${number}</span><b class="mono" style="font-size:30px;width:440px">${file}</b><span style="font-size:29px">${job}</span>`);
    tl.fromTo(slab, { y: -260, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "power4.in" }, at);
    unknown.forEach((word, position) => {
      const token = add(root, "pill rd mid", { x: 1110 + position * 170, y: y + 24, w: 150, h: 64 }, `<span style="font-size:29px">${word}</span>`);
      enter(token, at + 0.45, { x: -50 }, { duration: 0.35 });
    });
    return slab;
  });
  enter(text(root, 1110, 216, 28, "모르는 것"), t + 1.1, { y: 14 });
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
  travel(down, [0, 1, 2, 3], t + 6.8);
  tl.to(down, { opacity: 0, duration: 0.15 }, t + 8.6);
  travel(up, [3, 2, 1, 0], t + 8.65);
  return settle(root, 4, "다섯 층이 하나로 연결", "레이어", t + 10.8);
}
