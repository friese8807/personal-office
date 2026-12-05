// 해양사업본부 사무실 위젯 — Scriptable 앱에 이 글 전체를 붙여 넣어요. (처음 한 번만)
// 사무실 그림은 점검이 끝날 때마다 새로 찍혀 올라가고, 위젯은 그 그림을 받아 보여 줘요.
// 위젯을 누르면 사무실 화면(보기 전용)이 열려요.

const BASE = "https://raw.githubusercontent.com/friese8807/personal-office/widget/";
const OPEN_URL = "https://claude.ai/artifact/KstAYoLwA9YuUrqmqYJUhm";

const fm = FileManager.local();
const cache = name => fm.joinPath(fm.cacheDirectory(), "office-widget-" + name);
const family = config.widgetFamily || "medium";
const imgName = family === "small" ? "office-small.png" : family === "large" ? "office-large.png" : "office-medium.png";

// 그림·상태를 새로 받고, 안 되면 마지막에 받은 것을 씀
async function load(name, kind) {
  try {
    const r = new Request(BASE + name + "?t=" + Date.now());
    r.timeoutInterval = 15;
    if (kind === "img") { const v = await r.loadImage(); fm.writeImage(cache(name), v); return { v, stale: false }; }
    const v = await r.loadJSON(); fm.writeString(cache(name), JSON.stringify(v)); return { v, stale: false };
  } catch (e) {
    if (!fm.fileExists(cache(name))) return { v: null, stale: true };
    return { v: kind === "img" ? fm.readImage(cache(name)) : JSON.parse(fm.readString(cache(name))), stale: true };
  }
}

const img = await load(imgName, "img");
const meta = await load("meta.json", "json");

const w = new ListWidget();
w.url = OPEN_URL;
w.backgroundColor = new Color("#f3efe9");
w.refreshAfterDate = new Date(Date.now() + 60 * 60 * 1000);   // 1시간마다 다시 받아 봄(아이폰이 시점을 조정할 수 있음)
if (img.v) w.backgroundImage = img.v;
w.setPadding(8, 10, 8, 10);

// 위쪽 한 줄: 상태 배지
const top = w.addStack(); top.layoutHorizontally(); top.centerAlignContent();
const badge = top.addStack(); badge.backgroundColor = new Color("#1d2430", 0.82); badge.cornerRadius = 9; badge.setPadding(3, 8, 3, 8);
const m = meta.v;
let line = m ? (m.waiting ? `확인 대기 ${m.waiting}건` : "확인 대기 없음") + (family === "small" ? "" : ` · 일하는 중 ${m.working}명`) : "사무실";
const t1 = badge.addText(line); t1.font = Font.semiboldSystemFont(11); t1.textColor = Color.white(); t1.lineLimit = 1; t1.minimumScaleFactor = 0.7;
top.addSpacer();

w.addSpacer();

// 아래쪽: 찍은 시각
const bottom = w.addStack(); bottom.layoutHorizontally(); bottom.addSpacer();
const tb = bottom.addStack(); tb.backgroundColor = new Color("#ffffff", 0.78); tb.cornerRadius = 7; tb.setPadding(2, 6, 2, 6);
const t2 = tb.addText(img.v ? ((img.stale || meta.stale) ? "오프라인 · " : "") + (m ? m.at + " 기준" : "") : "그림을 아직 못 받았어요");
t2.font = Font.systemFont(9); t2.textColor = new Color("#3a3f47"); t2.lineLimit = 1;

if (config.runsInWidget) Script.setWidget(w);
else if (family === "large") await w.presentLarge();
else if (family === "small") await w.presentSmall();
else await w.presentMedium();
Script.complete();
