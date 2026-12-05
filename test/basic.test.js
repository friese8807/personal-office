const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('첫 화면 파일이 있고 제목이 "개인 사무실"이다', () => {
  assert.match(html, /<title>개인 사무실<\/title>/);
  assert.match(html, /<h1>개인 사무실<\/h1>/);
});

test('첫 화면이 연결한 스타일 파일이 실제로 있다', () => {
  const links = [...html.matchAll(/href="([^"]+\.css)"/g)].map(m => m[1]);
  assert.ok(links.length > 0);
  for (const href of links) assert.ok(fs.existsSync(path.join(root, href)), href + ' 없음');
});

const { formatToday } = require('../date.js');

test('오늘 날짜가 "YYYY년 M월 D일 (요일)" 모양으로 만들어진다', () => {
  assert.strictEqual(formatToday(new Date(2026, 11, 5)), '2026년 12월 5일 (토)');
  assert.strictEqual(formatToday(new Date(2026, 0, 1)), '2026년 1월 1일 (목)');
  assert.strictEqual(formatToday(new Date(2026, 11, 6)), '2026년 12월 6일 (일)');
});

test('첫 화면에 날짜 요소가 제목 다음, 안내 문구 앞에 있다', () => {
  const h1 = html.indexOf('<h1>');
  const today = html.indexOf('id="today"');
  const sub = html.indexOf('class="sub"');
  assert.ok(h1 < today && today < sub);
  assert.match(html, /<script src="date\.js"><\/script>/);
});

const tasks = require('../tasks.js');
const { addProject, addTask, toggleTask, removeTask, parseState } = tasks;
const MOF = '해양수산부';
const KHOA = '국립해양조사원';
const SAMPLE = '예시 해양조사 사업';

test('사업 추가: 지정한 기관 아래에 생긴다', () => {
  const s = addProject(parseState(''), KHOA, SAMPLE);
  assert.strictEqual(s.agencies[KHOA].length, 1);
  assert.strictEqual(s.agencies[KHOA][0].name, SAMPLE);
  assert.strictEqual(s.agencies[MOF].length, 0);
});

test('할 일 추가, 체크 토글, 삭제', () => {
  let s = addProject(parseState(''), MOF, SAMPLE);
  const pid = s.agencies[MOF][0].id;
  s = addTask(s, pid, '예시 보고서 작성');
  const task = s.agencies[MOF][0].tasks[0];
  assert.strictEqual(task.title, '예시 보고서 작성');
  assert.strictEqual(task.done, false);
  s = toggleTask(s, pid, task.id);
  assert.strictEqual(s.agencies[MOF][0].tasks[0].done, true);
  s = toggleTask(s, pid, task.id);
  assert.strictEqual(s.agencies[MOF][0].tasks[0].done, false);
  s = removeTask(s, pid, task.id);
  assert.strictEqual(s.agencies[MOF][0].tasks.length, 0);
});

test('빈 이름과 공백뿐인 이름은 사업·할 일 모두 거부된다', () => {
  const base = addProject(parseState(''), MOF, SAMPLE);
  const pid = base.agencies[MOF][0].id;
  for (const bad of ['', '   ', '\t\n']) {
    assert.deepStrictEqual(addProject(base, MOF, bad), base);
    assert.deepStrictEqual(addTask(base, pid, bad), base);
  }
});

test('parseState: 깨진 값이면 빈 상태가 나오고 예외가 없다', () => {
  const empty = { [MOF]: [], [KHOA]: [] };
  for (const bad of ['{깨짐', '', 'null', '[]', '"글자"', '123', '{"version":2,"agencies":{}}', '{"version":1}']) {
    let s;
    assert.doesNotThrow(() => { s = parseState(bad); }, bad);
    assert.deepStrictEqual(s.agencies, empty, bad);
  }
  assert.doesNotThrow(() => parseState(null));
  assert.doesNotThrow(() => parseState(undefined));
});

test('한 기관에 사업을 추가해도 다른 기관 데이터는 그대로다', () => {
  let s = addProject(parseState(''), MOF, SAMPLE);
  s = addTask(s, s.agencies[MOF][0].id, '예시 할 일');
  const before = JSON.stringify(s.agencies[MOF]);
  const after = addProject(s, KHOA, '예시 조사 사업 2');
  assert.strictEqual(JSON.stringify(after.agencies[MOF]), before);
  assert.strictEqual(after.agencies[KHOA].length, 1);
});

test('입력으로 준 상태 객체는 바뀌지 않는다', () => {
  const s = addTask(addProject(parseState(''), MOF, SAMPLE), 1, '예시 할 일');
  const snap = JSON.stringify(s);
  const pid = s.agencies[MOF][0].id;
  const tid = s.agencies[MOF][0].tasks[0].id;
  addProject(s, KHOA, '예시 사업');
  addTask(s, pid, '다른 할 일');
  toggleTask(s, pid, tid);
  removeTask(s, pid, tid);
  assert.strictEqual(JSON.stringify(s), snap);
});

const { addEvent, removeEvent, splitEvents } = tasks;
const { toDateKey } = require('../date.js');

test('toDateKey: 로컬 날짜 YYYY-MM-DD', () => {
  assert.strictEqual(toDateKey(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
  assert.strictEqual(toDateKey(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
});

test('일정 추가: 날짜·내용 필수, 시간 선택, 잘못된 형식 거부', () => {
  const base = parseState('');
  const ok = addEvent(base, '2026-12-10', '예시 보고회', '');
  assert.strictEqual(ok.events.length, 1);
  assert.strictEqual(addEvent(base, '2026-12-10', '예시 현장 조사', '09:30').events[0].time, '09:30');
  for (const [d, t, tm] of [['', 'x', ''], ['2026-12-10', '  ', ''], ['2026-02-30', 'x', ''], ['2026/12/10', 'x', ''], ['2026-12-10', 'x', '25:00'], ['2026-12-10', 'x', '9:00']]) {
    assert.deepStrictEqual(addEvent(base, d, t, tm), base, [d, t, tm].join('|'));
  }
  const snap = JSON.stringify(ok);
  removeEvent(ok, ok.events[0].id);
  assert.strictEqual(JSON.stringify(ok), snap);
  assert.strictEqual(removeEvent(ok, ok.events[0].id).events.length, 0);
});

test('일정 나누기와 정렬', () => {
  let s = parseState('');
  s = addEvent(s, '2026-12-08', '예시 C', '10:00');
  s = addEvent(s, '2026-12-08', '예시 B', '');
  s = addEvent(s, '2026-12-08', '예시 D', '10:00');
  s = addEvent(s, '2026-12-05', '예시 오늘', '');
  s = addEvent(s, '2026-12-01', '예시 지난1', '');
  s = addEvent(s, '2026-12-04', '예시 지난2', '');
  const r = splitEvents(s, '2026-12-05');
  assert.deepStrictEqual(r.upcoming.map(e => e.text), ['예시 B', '예시 C', '예시 D']);
  assert.deepStrictEqual(r.today.map(e => e.text), ['예시 오늘']);
  assert.deepStrictEqual(r.past.map(e => e.text), ['예시 지난2', '예시 지난1']);
});

test('저장 읽기: 옛 데이터·왕복·깨진 일정·id 겹침', () => {
  const old = '{"version":1,"nextId":3,"agencies":{"해양수산부":[{"id":1,"name":"예시 사업","tasks":[{"id":2,"title":"예시","done":false}]}],"국립해양조사원":[]}}';
  const s0 = parseState(old);
  assert.deepStrictEqual(s0.events, []);
  assert.strictEqual(s0.agencies[MOF][0].tasks.length, 1);
  const s1 = addEvent(s0, '2026-12-10', '예시 보고회', '14:00');
  assert.deepStrictEqual(parseState(JSON.stringify(s1)).events, s1.events);
  assert.strictEqual(new Set([1, 2, s1.events[0].id]).size, 3);
  const broken = JSON.parse(JSON.stringify(s1));
  broken.events.push({ id: 1, date: '2026-12-11', text: 'x', time: '' }, { id: 9, date: '2026-02-30', text: 'x', time: '' }, null);
  const r = parseState(JSON.stringify(broken));
  assert.strictEqual(r.events.length, 1);
  assert.strictEqual(r.agencies[MOF].length, 1);
  assert.doesNotThrow(() => parseState('{"version":1,"agencies":{},"events":5}'));
});

test('일정 보강: lossy 판정, 같은 시각 입력 순서, 상태 불변, id 겹침 없음', () => {
  const { parseStateInfo } = tasks;
  const old = '{"version":1,"nextId":3,"agencies":{"해양수산부":[{"id":1,"name":"예시 사업","tasks":[{"id":2,"title":"예시","done":false}]}],"국립해양조사원":[]}}';
  const info = parseStateInfo(old);
  assert.strictEqual(info.lossy, false);
  assert.deepStrictEqual(info.state.events, []);
  assert.strictEqual(info.state.agencies[MOF][0].name, '예시 사업');

  let s = addProject(parseState(''), MOF, SAMPLE);
  s = addTask(s, s.agencies[MOF][0].id, '예시 할 일');
  s = addEvent(s, '2026-12-08', '예시 먼저', '10:00');
  s = addEvent(s, '2026-12-08', '예시 나중', '10:00');
  const snap = JSON.stringify(s);
  const r = splitEvents(s, '2026-12-05');
  assert.deepStrictEqual(r.upcoming.map(e => e.text), ['예시 먼저', '예시 나중']);
  assert.strictEqual(JSON.stringify(s), snap);
  const ids = [s.agencies[MOF][0].id, s.agencies[MOF][0].tasks[0].id, ...s.events.map(e => e.id)];
  assert.strictEqual(new Set(ids).size, ids.length);
  assert.strictEqual(parseStateInfo(JSON.stringify(s)).lossy, false);

  const broken = JSON.parse(snap);
  broken.events.push(null, { id: 77, date: '2026-12-11', text: 'x', time: '99:99' }, { date: '2026-12-11', text: 'x', time: '' }, { id: s.agencies[MOF][0].id, date: '2026-12-11', text: 'x', time: '' });
  let b;
  assert.doesNotThrow(() => { b = parseStateInfo(JSON.stringify(broken)); });
  assert.strictEqual(b.lossy, true);
  assert.strictEqual(b.state.events.length, 2);
  assert.strictEqual(b.state.agencies[MOF][0].tasks.length, 1);
  const notArr = parseStateInfo('{"version":1,"agencies":{"해양수산부":[],"국립해양조사원":[]},"events":5}');
  assert.strictEqual(notArr.lossy, true);
});

test('소스에 fetch, XMLHttpRequest, 외부 script 가 없다', () => {
  for (const file of ['index.html', 'tasks.js']) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    assert.doesNotMatch(src, /\bfetch\s*\(/, file);
    assert.doesNotMatch(src, /XMLHttpRequest/, file);
    assert.doesNotMatch(src, /<script[^>]+src=["']\s*(https?:)?\/\//i, file);
  }
});
