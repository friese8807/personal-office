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

test('소스에 fetch, XMLHttpRequest, 외부 script 가 없다', () => {
  for (const file of ['index.html', 'tasks.js']) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    assert.doesNotMatch(src, /\bfetch\s*\(/, file);
    assert.doesNotMatch(src, /XMLHttpRequest/, file);
    assert.doesNotMatch(src, /<script[^>]+src=["']\s*(https?:)?\/\//i, file);
  }
});
