/* index.html 을 프레임 단위로 찍어 guide-motion.mp4 를 만든다.
     PLAYWRIGHT=<playwright-core 경로> [CHROME=<실행 파일>] node demo/video/render.cjs
     node demo/video/render.cjs --still 3,12.5 <폴더>   # 확인용 정지 화면
     node demo/video/render.cjs --cues                  # 효과음 시각을 sound/cues.json 에 기록 */
const { execFileSync, spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");

const FPS = 30, WORKERS = 5;
const URL = `file://${path.join(__dirname, "index.html")}?render`;
const OUTPUT = path.join(__dirname, "guide-motion.mp4");
const CUES = path.join(__dirname, "sound", "cues.json");
const SOUNDTRACK = path.join(__dirname, "sound", "soundtrack.m4a");

async function open(browser) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (error) => { throw error; });
  await page.goto(URL, { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode()));
  });
  return page;
}

async function encodePart(browser, from, to, file) {
  const page = await open(browser);
  const ffmpeg = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", FPS, "-i", "-",
    "-vf", "scale=in_range=pc:out_range=tv", "-c:v", "libx264", "-preset", "fast", "-crf", "17", "-threads", "2", "-pix_fmt", "yuv420p", file], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((resolve, reject) => ffmpeg.on("close", (code) => (code ? reject(new Error(`ffmpeg ${code}`)) : resolve())));
  for (let frame = from; frame < to; frame += 1) {
    await page.evaluate((at) => window.seek(at), frame / FPS);
    const image = await page.screenshot({ type: "jpeg", quality: 95 });
    if (!ffmpeg.stdin.write(image)) await new Promise((resolve) => ffmpeg.stdin.once("drain", resolve));
  }
  ffmpeg.stdin.end();
  await done;
  await page.close();
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const probe = await open(browser);
  if (process.argv[2] === "--still") {
    const [, , , times, folder] = process.argv;
    for (const at of times.split(",").map(Number)) {
      await probe.evaluate((value) => window.seek(value), at);
      await probe.screenshot({ path: path.join(folder, `${String(at).padStart(6, "0")}.jpg`), type: "jpeg", quality: 85 });
    }
    console.log(await probe.evaluate(() => ({ duration: window.duration, chapters: window.chapters })));
    await browser.close();
    return;
  }
  const plan = `${JSON.stringify(await probe.evaluate(() => window.soundPlan()), null, 1)}\n`;
  if (process.argv[2] === "--cues") {
    fs.writeFileSync(CUES, plan);
    console.log(CUES);
    await browser.close();
    return;
  }
  // 장면 시각이 바뀌었는데 소리를 다시 만들지 않았다면 어긋난 영상을 만들지 않고 멈춘다
  if (fs.readFileSync(CUES, "utf8") !== plan) throw new Error("장면과 소리가 어긋납니다. render.cjs --cues 와 sound/build_sound.py 를 다시 실행하세요");
  const frames = Math.ceil((await probe.evaluate(() => window.duration)) * FPS);
  await probe.close();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "guide-motion-"));
  const bounds = [...Array(WORKERS + 1).keys()].map((index) => Math.round((frames * index) / WORKERS));
  const parts = bounds.slice(1).map((_, index) => path.join(temp, `${index}.mp4`));
  await Promise.all(parts.map((file, index) => encodePart(browser, bounds[index], bounds[index + 1], file)));
  await browser.close();
  const list = path.join(temp, "list.txt");
  fs.writeFileSync(list, parts.map((file) => `file '${file}'`).join("\n"));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-i", SOUNDTRACK, "-map", "0:v", "-map", "1:a", "-c", "copy", "-t", String(frames / FPS), "-movflags", "+faststart", OUTPUT]);
  fs.rmSync(temp, { recursive: true });
  console.log(`${OUTPUT}: ${frames} frames, ${(fs.statSync(OUTPUT).size / 1e6).toFixed(1)} MB`);
}

main().catch((error) => { console.error(error); process.exit(1); });
