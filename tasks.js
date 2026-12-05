var AGENCIES = ['해양수산부', '국립해양조사원'];
var STORAGE_KEY = 'personal-office-tasks';

function emptyState() {
  return { version: 1, nextId: 1, agencies: { '해양수산부': [], '국립해양조사원': [] } };
}

function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

function cleanText(text) {
  return typeof text === 'string' ? text.trim() : '';
}

function addProject(state, agency, name) {
  var next = cloneState(state);
  var clean = cleanText(name);
  if (!clean || AGENCIES.indexOf(agency) === -1) return next;
  next.agencies[agency].push({ id: next.nextId, name: clean, tasks: [] });
  next.nextId += 1;
  return next;
}

function findProject(next, projectId) {
  for (var i = 0; i < AGENCIES.length; i++) {
    var list = next.agencies[AGENCIES[i]];
    for (var j = 0; j < list.length; j++) {
      if (list[j].id === projectId) return list[j];
    }
  }
  return null;
}

function addTask(state, projectId, title) {
  var next = cloneState(state);
  var clean = cleanText(title);
  var project = findProject(next, projectId);
  if (!clean || !project) return next;
  project.tasks.push({ id: next.nextId, title: clean, done: false });
  next.nextId += 1;
  return next;
}

function toggleTask(state, projectId, taskId) {
  var next = cloneState(state);
  var project = findProject(next, projectId);
  if (!project) return next;
  for (var i = 0; i < project.tasks.length; i++) {
    if (project.tasks[i].id === taskId) project.tasks[i].done = !project.tasks[i].done;
  }
  return next;
}

function removeTask(state, projectId, taskId) {
  var next = cloneState(state);
  var project = findProject(next, projectId);
  if (!project) return next;
  project.tasks = project.tasks.filter(function (t) { return t.id !== taskId; });
  return next;
}

// 저장 문자열을 읽는다. 항목 하나가 이상해도 나머지는 살리고, 버린 것이 있으면 lossy 로 알린다.
function parseStateInfo(text) {
  var lossy = false;
  var data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { state: emptyState(), lossy: text !== null && text !== undefined };
  }
  if (!data || typeof data !== 'object' || data.version !== 1 || !data.agencies || typeof data.agencies !== 'object') {
    return { state: emptyState(), lossy: true };
  }
  var result = { version: 1, nextId: 1, agencies: {} };
  var seen = {};
  var maxId = 0;
  for (var i = 0; i < AGENCIES.length; i++) {
    var list = data.agencies[AGENCIES[i]];
    result.agencies[AGENCIES[i]] = [];
    if (!Array.isArray(list)) { lossy = true; continue; }
    for (var j = 0; j < list.length; j++) {
      var p = list[j];
      if (!p || typeof p.id !== 'number' || typeof p.name !== 'string' || !Array.isArray(p.tasks) || seen[p.id]) { lossy = true; continue; }
      seen[p.id] = true;
      if (p.id > maxId) maxId = p.id;
      var tasks = [];
      for (var k = 0; k < p.tasks.length; k++) {
        var t = p.tasks[k];
        if (!t || typeof t.id !== 'number' || typeof t.title !== 'string' || seen[t.id]) { lossy = true; continue; }
        seen[t.id] = true;
        if (t.id > maxId) maxId = t.id;
        tasks.push({ id: t.id, title: t.title, done: t.done === true });
      }
      result.agencies[AGENCIES[i]].push({ id: p.id, name: p.name, tasks: tasks });
    }
  }
  var stored = typeof data.nextId === 'number' && isFinite(data.nextId) ? data.nextId : 1;
  if (stored < 1) lossy = true;
  result.nextId = Math.max(stored, maxId + 1, 1);
  return { state: result, lossy: lossy };
}

function parseState(text) {
  return parseStateInfo(text).state;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    addProject: addProject,
    addTask: addTask,
    toggleTask: toggleTask,
    removeTask: removeTask,
    parseState: parseState
  };
}

if (typeof document !== 'undefined') {
  (function () {
    var root = document.getElementById('agencies');
    if (!root) return;
    var state = emptyState();
    var lastBackedUp = null;
    var notice = document.createElement('p');
    notice.className = 'notice';
    notice.setAttribute('role', 'alert');
    notice.hidden = true;
    root.parentNode.insertBefore(notice, root);

    function showNotice(text) {
      notice.textContent = text || '';
      notice.hidden = !text;
    }

    // 저장소에서 읽는다. 일부만 깨져 있으면 살릴 수 있는 것만 살리고, 원본은 따로 보관한다.
    function load() {
      var raw = null;
      try { raw = window.localStorage.getItem(STORAGE_KEY); } catch (e) { return state; }
      var info = parseStateInfo(raw);
      if (info.lossy && raw !== lastBackedUp) {
        try {
          window.localStorage.setItem(STORAGE_KEY + '-backup-' + Date.now(), raw);
          lastBackedUp = raw;
          showNotice('저장된 내용 일부를 읽지 못해 읽을 수 있는 것만 불러왔습니다. 원본은 이 브라우저에 따로 보관해 두었습니다.');
        } catch (e) {
          showNotice('저장된 내용 일부를 읽지 못했고 원본을 따로 보관하지도 못했습니다.');
        }
      }
      return info.state;
    }

    // 항상 저장소의 최신 내용에 변경을 적용한다(다른 탭이 추가한 항목을 덮어쓰지 않도록).
    function update(change) {
      state = change(load());
      pushRemote();
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        if (notice.textContent.indexOf('저장하지 못') === 0) showNotice('');
      } catch (e) {
        showNotice('저장하지 못했습니다. 화면에는 보이지만 새로고침하면 사라질 수 있습니다. (브라우저 저장 공간을 확인해 주세요)');
      }
      render();
    }

    function el(tag, className, text) {
      var node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    }

    function inputRow(key, placeholder, buttonText, onSubmit) {
      var form = el('form', 'add-row');
      var input = el('input');
      input.type = 'text';
      input.placeholder = placeholder;
      input.setAttribute('data-key', key);
      var btn = el('button', '', buttonText);
      btn.type = 'submit';
      form.appendChild(input);
      form.appendChild(btn);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var value = input.value;
        input.value = '';
        onSubmit(value);
      });
      return form;
    }

    function renderProject(project) {
      var card = el('div', 'project');
      card.appendChild(el('h3', '', project.name));
      var ul = el('ul', 'task-list');
      project.tasks.forEach(function (task) {
        var li = el('li', 'task' + (task.done ? ' done' : ''));
        var label = el('label');
        var cb = el('input');
        cb.type = 'checkbox';
        cb.checked = task.done;
        cb.addEventListener('change', function () {
          update(function (s) { return toggleTask(s, project.id, task.id); });
        });
        label.appendChild(cb);
        label.appendChild(el('span', '', task.title));
        var del = el('button', 'del', '삭제');
        del.type = 'button';
        del.addEventListener('click', function () {
          update(function (s) { return removeTask(s, project.id, task.id); });
        });
        li.appendChild(label);
        li.appendChild(del);
        ul.appendChild(li);
      });
      card.appendChild(ul);
      card.appendChild(inputRow('t:' + project.id, '할 일 입력', '할 일 추가', function (v) {
        update(function (s) { return addTask(s, project.id, v); });
      }));
      return card;
    }

    function render() {
      // 다시 그리기 전에 다른 입력칸에 쓰던 글과 포커스를 기억해 둔다.
      var drafts = {};
      var focusKey = null;
      var old = root.querySelectorAll('input[data-key]');
      for (var i = 0; i < old.length; i++) {
        drafts[old[i].getAttribute('data-key')] = old[i].value;
        if (old[i] === document.activeElement) focusKey = old[i].getAttribute('data-key');
      }
      root.textContent = '';
      var total = 0;
      AGENCIES.forEach(function (agency) {
        var section = el('section', 'agency');
        section.appendChild(el('h2', '', agency));
        var projects = state.agencies[agency];
        total += projects.length;
        projects.forEach(function (p) { section.appendChild(renderProject(p)); });
        section.appendChild(inputRow('p:' + agency, '사업명 입력', '사업 추가', function (v) {
          update(function (s) { return addProject(s, agency, v); });
        }));
        root.appendChild(section);
      });
      if (total === 0) {
        root.insertBefore(el('p', 'empty', '아직 사업이 없습니다. 발주기관 아래에서 사업을 추가해 보세요.'), root.firstChild);
      }
      var fresh = root.querySelectorAll('input[data-key]');
      for (var j = 0; j < fresh.length; j++) {
        var key = fresh[j].getAttribute('data-key');
        if (drafts[key]) fresh[j].value = drafts[key];
        if (key === focusKey) fresh[j].focus();
      }
    }

    // 여러 기기에서 같이 보기: Claude 화면 안에서 열면 서이사님 계정의 비공개 저장칸에 함께 저장한다.
    // (Claude 밖에서 열거나 저장칸을 못 쓰면 지금처럼 이 브라우저에만 저장)
    var remote = null;
    var syncLine = el('p', 'sync', '이 기기에만 저장 중');
    root.parentNode.insertBefore(syncLine, root);

    // 저장은 한 번에 하나씩: 저장 중에 또 바뀌면 끝난 뒤 마지막 내용만 한 번 더 보낸다.
    var saving = false, again = false;
    function pushRemote() {
      if (!remote) return;
      if (saving) { again = true; return; }
      saving = true;
      remote.set({ json: JSON.stringify(state), at: Date.now() }).then(function () {
        syncLine.textContent = '여러 기기에서 같이 보는 중 · 저장됨';
      }, function () {
        syncLine.textContent = '이 기기에는 저장했지만 다른 기기로는 아직 못 보냈습니다. 다음에 고치면 다시 보냅니다.';
      }).then(function () {
        saving = false;
        if (again) { again = false; pushRemote(); }
      });
    }

    function startSync() {
      var c = window.claude;
      if (!c || typeof c.use !== 'function') return;
      Promise.all([c.use('db'), c.use('user')]).then(function (got) {
        var db = got[0], user = got[1];
        if (!db || !user) return null;
        return user.id().then(function (id) {
          if (!id) return;
          var ref = db.doc('data/users/' + id + '/office-tasks');
          var decided = false;
          var timer = setTimeout(function () { syncLine.textContent = '다른 기기와 연결이 늦어 이 기기에만 저장 중'; }, 10000);
          ref.onSnapshot(function (snap) {
            var meta = snap.metadata || {};
            if (meta.hasPendingWrites) return;          // 방금 내가 보낸 것: 이미 화면에 있음
            var data = snap.exists ? snap.data() : null;
            if (data && typeof data.json === 'string') {
              state = parseStateInfo(data.json).state;
              try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
              render();
            }
            if (meta.fromCache) return;                  // 확인된 답을 기다린다
            clearTimeout(timer);
            if (!decided) {
              decided = true;
              remote = ref;
              // 저장칸이 비어 있으면 이 기기에 적어 둔 것을 처음 한 번 올려 둔다
              if (!data) { state = load(); if (JSON.stringify(state) !== JSON.stringify(emptyState())) pushRemote(); }
            }
            syncLine.textContent = '여러 기기에서 같이 보는 중';
          }, function () {
            clearTimeout(timer);
            remote = null;
            syncLine.textContent = '다른 기기와 연결하지 못해 이 기기에만 저장 중';
          });
        });
      }).catch(function () {});
    }

    state = load();
    render();
    startSync();

    // 다른 탭에서 바뀌면 최신 내용을 다시 읽어 보여 준다.
    window.addEventListener('storage', function (ev) {
      if (ev.key !== null && ev.key !== STORAGE_KEY) return;
      state = load();
      render();
    });
  })();
}
