(function () {
  'use strict';

  const data = window.__SCHEDULE__;
  const $ = (id) => document.getElementById(id);

  const scheduleArea = $('scheduleArea');
  const dayTabsWrap = $('dayTabsWrap');
  const dayTabs = $('dayTabs');
  const weekSelect = $('weekSelect');
  const weekTitle = $('weekTitle');
  const weekKicker = $('weekKicker');
  const parityBadge = $('parityBadge');
  const weekCountBadge = $('weekCountBadge');
  const statusLine = $('statusLine');
  const syncInfo = $('syncInfo');
  const searchInput = $('searchInput');
  const clearSearchBtn = $('clearSearch');
  const prevBtn = $('prevWeek');
  const nextBtn = $('nextWeek');
  const todayBtn = $('todayBtn');
  const dlg = $('lessonDialog');
  const dialogBody = $('dialogBody');

  const PALETTE = [
    { bg: '#e9f0ff', line: '#3056e0' },
    { bg: '#e7f6ee', line: '#1c8f5a' },
    { bg: '#fff3dd', line: '#c47a00' },
    { bg: '#f2ebff', line: '#7244d8' },
    { bg: '#ffe9ec', line: '#cf3f57' },
    { bg: '#e3f5f8', line: '#0d879c' },
    { bg: '#f5f0e3', line: '#93722a' },
    { bg: '#eceffa', line: '#5264bb' }
  ];

  const MONTHS_GEN = [
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
  ];

  const PLURAL_LESSON = ['занятие', 'занятия', 'занятий'];

  if (!data || !data.weeks || !Object.keys(data.weeks).length) {
    scheduleArea.innerHTML = '';
    const empty = makeEmpty(
      'Данные расписания ещё не загружены',
      'Запустите сборщик sync.cjs в папке проекта — он сохранит расписание и обновит страницу.'
    );
    scheduleArea.append(empty);
    weekTitle.textContent = 'Нет данных';
    syncInfo.textContent = '';
    return;
  }

  const weekStarts = Object.keys(data.weeks).sort();
  const weekIndex = {};
  weekStarts.forEach((ws, i) => { weekIndex[ws] = i; });

  const todayISO = toISO(new Date());
  const todayWeekday = (new Date().getDay() + 6) % 7;

  const state = {
    weekStart: weekStarts[weekStarts.length - 1],
    dayIndex: 0,
    query: ''
  };

  function toISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function parseISODate(iso) {
    const parts = String(iso).split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function plural(n, forms) {
    const n10 = n % 10;
    const n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return forms[0];
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return forms[1];
    return forms[2];
  }

  function fmtRange(ws, we) {
    const s = parseISODate(ws);
    const e = parseISODate(we);
    const sd = s.getDate();
    const ed = e.getDate();
    const sm = MONTHS_GEN[s.getMonth()];
    const em = MONTHS_GEN[e.getMonth()];
    const sy = s.getFullYear();
    const ey = e.getFullYear();
    if (sy === ey && s.getMonth() === e.getMonth()) {
      return sd + '–' + ed + ' ' + sm + ' ' + sy;
    }
    if (sy === ey) {
      return sd + ' ' + sm + ' — ' + ed + ' ' + em + ' ' + sy;
    }
    return sd + ' ' + sm + ' ' + sy + ' — ' + ed + ' ' + em + ' ' + ey;
  }

  function parityText(parity) {
    const p = String(parity || '').toLowerCase();
    if (p.indexOf('неч') !== -1) return 'Нечётная неделя';
    if (p.indexOf('чет') !== -1 || p.indexOf('чёт') !== -1) return 'Чётная неделя';
    return parity || '';
  }

  function prettyKind(kind) {
    const base = String(kind || '').replace(/\s+в$/i, '').trim();
    if (!base) return '';
    const lower = base.toLowerCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }

  function colorFor(name) {
    let h = 0;
    const s = String(name || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return PALETTE[h % PALETTE.length];
  }

  function normText(value) {
    return String(value || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  }

  function searchTokens(query) {
    return normText(query).split(' ').filter(Boolean);
  }

  function lessonMatches(lesson, tokens) {
    if (!tokens.length) return true;
    const hay = normText([
      lesson.discipline,
      lesson.kind,
      lesson.classrooms.join(' '),
      lesson.lecturers.join(' ')
    ].join(' '));
    return tokens.every((t) => hay.indexOf(t) !== -1);
  }

  function realLessons(day) {
    return day.lessons.filter((l) => !l.empty);
  }

  function countLessons(week) {
    let n = 0;
    week.days.forEach((d) => { n += realLessons(d).length; });
    return n;
  }

  function findWeekByDate(iso) {
    return weekStarts.find((ws) => iso >= ws && iso <= data.weeks[ws].weekEnd) || null;
  }

  function nearestWeek() {
    const cur = findWeekByDate(todayISO);
    if (cur) return cur;
    return todayISO < weekStarts[0] ? weekStarts[0] : weekStarts[weekStarts.length - 1];
  }

  function firstDayWithLessons(week) {
    const found = week.days.find((d) => realLessons(d).length > 0);
    return found ? found.index : 0;
  }

  function formatGenerated(iso) {
    try {
      return new Date(iso).toLocaleString('ru-RU', {
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return '';
    }
  }

  function updateHash() {
    const params = new URLSearchParams();
    params.set('week', state.weekStart);
    params.set('day', String(state.dayIndex));
    if (state.query) params.set('q', state.query);
    try {
      history.replaceState(null, '', '#' + params.toString());
    } catch (e) {
      // file:// or restricted context: keep working without URL updates
    }
  }

  function applyHash() {
    let params;
    try {
      params = new URLSearchParams(location.hash.replace(/^#/, ''));
    } catch (e) {
      return;
    }
    const w = params.get('week');
    if (w && data.weeks[w]) state.weekStart = w;
    const d = Number(params.get('day'));
    if (Number.isInteger(d) && d >= 0 && d <= 6) state.dayIndex = d;
    const q = params.get('q');
    if (q) state.query = q.slice(0, 80);
  }

  function setupInitialState() {
    state.weekStart = nearestWeek();
    state.query = '';
    const currentWeek = findWeekByDate(todayISO);
    state.dayIndex = state.weekStart === currentWeek
      ? todayWeekday
      : firstDayWithLessons(data.weeks[state.weekStart]);

    if (location.hash && location.hash.length > 1) {
      applyHash();
    }

    if (!Number.isInteger(state.dayIndex) || state.dayIndex < 0 || state.dayIndex > 6) state.dayIndex = 0;
    searchInput.value = state.query;
    clearSearchBtn.hidden = !state.query;
  }

  function buildWeekSelect() {
    weekSelect.innerHTML = '';
    weekStarts.forEach((ws) => {
      const w = data.weeks[ws];
      const opt = document.createElement('option');
      opt.value = ws;
      opt.textContent = fmtRange(w.weekStart, w.weekEnd);
      weekSelect.appendChild(opt);
    });
  }

  function updateChrome() {
    const w = data.weeks[state.weekStart];
    const isCurrent = todayISO >= w.weekStart && todayISO <= w.weekEnd;
    weekKicker.textContent = isCurrent ? 'Текущая неделя' : 'Неделя';
    weekTitle.textContent = fmtRange(w.weekStart, w.weekEnd);
    parityBadge.textContent = parityText(w.parity);

    const total = countLessons(w);
    weekCountBadge.textContent = total + ' ' + plural(total, PLURAL_LESSON);

    weekSelect.value = state.weekStart;

    const idx = weekIndex[state.weekStart];
    prevBtn.disabled = idx === 0;
    nextBtn.disabled = idx === weekStarts.length - 1;

    const generated = data.meta && data.meta.generatedAt ? formatGenerated(data.meta.generatedAt) : '';
    const sourceUpdated = w.sourceUpdatedAt || '';
    const parts = [];
    if (generated) parts.push('Копия обновлена: ' + generated);
    if (sourceUpdated) parts.push('Данные сайта: ' + sourceUpdated);
    syncInfo.textContent = parts.join(' · ');
  }

  function makeEmpty(titleText, text) {
    const div = document.createElement('div');
    div.className = 'empty-state';
    const mark = document.createElement('div');
    mark.className = 'empty-state-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"></rect><path d="M8 3v4M16 3v4M3 10h18"></path><path d="M9 15h6"></path></svg>';
    const h = document.createElement('h3');
    h.textContent = titleText;
    const p = document.createElement('p');
    p.textContent = text;
    div.append(mark, h, p);
    return div;
  }

  function makeLessonCard(lesson, opts) {
    const p = colorFor(lesson.discipline);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'lesson-card' + (opts.list ? ' is-list' : '');
    card.style.setProperty('--c-bg', p.bg);
    card.style.setProperty('--c-line', p.line);

    const time = document.createElement('span');
    time.className = 'card-time';
    time.textContent = lesson.start + '–' + lesson.end;

    const title = document.createElement('span');
    title.className = 'card-title';
    title.textContent = lesson.discipline;

    const meta = document.createElement('span');
    meta.className = 'card-meta';

    if (lesson.classrooms.length) {
      const room = document.createElement('span');
      room.className = 'card-room';
      room.textContent = 'Ауд. ' + lesson.classrooms.join(', ');
      meta.append(room);
    }
    if (lesson.lecturers.length) {
      const lec = document.createElement('span');
      lec.className = 'card-lecturer';
      lec.textContent = lesson.lecturers.join('; ');
      meta.append(lec);
    }

    card.append(time, title, meta);

    const ariaParts = [
      lesson.discipline,
      lesson.start + '–' + lesson.end,
      lesson.classrooms.length ? 'аудитория ' + lesson.classrooms.join(', ') : '',
      lesson.lecturers.length ? 'преподаватель ' + lesson.lecturers.join(', ') : '',
      'подробнее'
    ].filter(Boolean);
    card.setAttribute('aria-label', ariaParts.join(', '));

    card.addEventListener('click', () => openLesson(lesson, opts.day));
    return card;
  }

  function bellSlots(week) {
    const map = new Map();
    week.days.forEach((day) => {
      day.lessons.forEach((l) => {
        if (l.start && !map.has(l.start)) map.set(l.start, { start: l.start, end: l.end });
      });
    });
    return Array.from(map.values()).sort((a, b) => a.start.localeCompare(b.start));
  }

  function renderGrid(week, tokens) {
    const grid = document.createElement('div');
    grid.className = 'week-grid';
    grid.setAttribute('role', 'table');
    grid.setAttribute('aria-label', 'Расписание на неделю');

    const corner = document.createElement('div');
    corner.className = 'grid-corner';
    corner.setAttribute('role', 'columnheader');
    grid.append(corner);

    week.days.forEach((day) => {
      const head = document.createElement('div');
      head.className = 'grid-day-head' + (day.date === todayISO ? ' is-today' : '');
      head.setAttribute('role', 'columnheader');

      const short = document.createElement('span');
      short.className = 'grid-day-short';
      short.textContent = day.short;

      const date = document.createElement('span');
      date.className = 'grid-day-date';
      date.textContent = day.dateLabel;

      const n = realLessons(day).filter((l) => lessonMatches(l, tokens)).length;
      const count = document.createElement('span');
      count.className = 'grid-day-count';
      count.textContent = n ? n + ' ' + plural(n, PLURAL_LESSON) : 'нет занятий';

      head.append(short, date, count);
      grid.append(head);
    });

    const slots = bellSlots(week);
    slots.forEach((slot) => {
      const time = document.createElement('div');
      time.className = 'grid-time';
      time.setAttribute('role', 'rowheader');
      const start = document.createElement('span');
      start.className = 'time-start';
      start.textContent = slot.start;
      const end = document.createElement('span');
      end.className = 'time-end';
      end.textContent = slot.end;
      time.append(start, end);
      grid.append(time);

      week.days.forEach((day) => {
        const cell = document.createElement('div');
        cell.className = 'grid-cell';
        cell.setAttribute('role', 'cell');

        const lesson = day.lessons.find((l) => !l.empty && l.start === slot.start);
        if (lesson && lessonMatches(lesson, tokens)) {
          cell.append(makeLessonCard(lesson, { list: false, day: day }));
        } else {
          const dot = document.createElement('span');
          dot.className = 'no-lesson';
          dot.setAttribute('aria-hidden', 'true');
          cell.append(dot);
        }
        grid.append(cell);
      });
    });

    scheduleArea.append(grid);
  }

  function renderDayTabs(week) {
    dayTabsWrap.hidden = false;
    dayTabs.innerHTML = '';
    week.days.forEach((day) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'day-tab';
      if (day.date === todayISO) btn.classList.add('is-today');
      btn.dataset.day = String(day.index);
      const active = day.index === state.dayIndex;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');

      const n = realLessons(day).length;

      const short = document.createElement('span');
      short.className = 'day-tab-short';
      short.textContent = day.short;

      const num = document.createElement('span');
      num.className = 'day-tab-num';
      num.textContent = String(parseISODate(day.date).getDate());

      const count = document.createElement('span');
      count.className = 'day-tab-count';
      count.textContent = n ? n + ' ' + plural(n, PLURAL_LESSON) : '—';

      btn.append(short, num, count);
      btn.setAttribute('aria-label', day.name + ', ' + day.dateLabel + ': ' + (n ? n + ' ' + plural(n, PLURAL_LESSON) : 'занятий нет'));
      btn.addEventListener('click', () => {
        state.dayIndex = day.index;
        updateHash();
        renderSchedule();
      });
      dayTabs.appendChild(btn);
    });
  }

  function renderDayList(week, dayIndex, tokens) {
    const day = week.days.find((d) => d.index === dayIndex) || week.days[0];
    const lessons = realLessons(day);
    if (!lessons.length) {
      scheduleArea.append(makeEmpty(
        'В этот день занятий нет',
        'Выберите другой день недели — на вкладках отмечено количество занятий.'
      ));
      return;
    }

    if (tokens.length) {
      const list = document.createElement('div');
      list.className = 'day-list';
      let total = 0;
      week.days.forEach((d) => {
        const matches = realLessons(d).filter((l) => lessonMatches(l, tokens));
        if (!matches.length) return;
        total += matches.length;
        const heading = document.createElement('p');
        heading.className = 'search-day';
        heading.textContent = d.name + ', ' + d.dateLabel;
        list.append(heading);
        matches.forEach((l) => list.append(makeLessonCard(l, { list: true, day: d })));
      });

      if (!total) {
        scheduleArea.append(makeEmpty(
          'Ничего не найдено',
          'Попробуйте изменить запрос — например, «история», «Фролова» или «1302».'
        ));
      } else {
        scheduleArea.append(list);
      }
      return;
    }

    const list = document.createElement('div');
    list.className = 'day-list';
    lessons.forEach((l) => list.append(makeLessonCard(l, { list: true, day: day })));
    scheduleArea.append(list);
  }

  function renderSchedule() {
    const week = data.weeks[state.weekStart];
    if (!week) return;
    const tokens = searchTokens(state.query);
    const isDesktop = window.matchMedia('(min-width: 1080px)').matches;

    dayTabsWrap.hidden = true;
    scheduleArea.innerHTML = '';

    let shown = 0;
    week.days.forEach((day) => {
      shown += realLessons(day).filter((l) => lessonMatches(l, tokens)).length;
    });

    if (isDesktop) {
      if (tokens.length && shown === 0) {
        scheduleArea.append(makeEmpty(
          'Ничего не найдено',
          'Попробуйте изменить запрос — например, «история», «Фролова» или «1302».'
        ));
      } else {
        renderGrid(week, tokens);
      }
    } else if (tokens.length) {
      renderDayList(week, state.dayIndex, tokens);
    } else {
      renderDayTabs(week);
      renderDayList(week, state.dayIndex, tokens);
    }

    if (state.query) {
      if (shown === 0) {
        statusLine.textContent = 'По запросу «' + state.query + '» на этой неделе ничего не найдено.';
      } else {
        statusLine.textContent = 'По запросу «' + state.query + '» на этой неделе найдено: ' + shown + ' ' + plural(shown, PLURAL_LESSON) + '.';
      }
    } else {
      const total = countLessons(week);
      const daysWith = week.days.filter((d) => realLessons(d).length > 0).length;
      statusLine.textContent = 'Занятий на неделе: ' + total + ' · дней с занятиями: ' + daysWith + '.';
    }
  }

  function openLesson(lesson, day) {
    const p = colorFor(lesson.discipline);
    dlg.style.setProperty('--c-bg', p.bg);
    dlg.style.setProperty('--c-line', p.line);

    dialogBody.innerHTML = '';

    const top = document.createElement('div');
    top.className = 'dialog-top';

    const time = document.createElement('p');
    time.className = 'dialog-time';
    time.textContent = lesson.start + '–' + lesson.end + ' · ' + day.name + ', ' + day.dateLabel;

    const h = document.createElement('h2');
    h.className = 'dialog-title';
    h.id = 'dialogTitle';
    h.textContent = lesson.discipline;

    top.append(time, h);

    const body = document.createElement('div');
    body.className = 'dialog-body';

    if (lesson.kind) body.append(makeDetail('Тип занятия', prettyKind(lesson.kind)));
    if (lesson.classrooms.length) body.append(makeDetailList('Аудитория', lesson.classrooms));
    if (lesson.lecturers.length) {
      body.append(makeDetailList(lesson.lecturers.length > 1 ? 'Преподаватели' : 'Преподаватель', lesson.lecturers));
    }

    const note = document.createElement('p');
    note.className = 'detail-note';
    note.textContent = 'Данные расписания — с официального сайта СурГПУ. Нажмите Esc или на крестик, чтобы закрыть.';
    body.append(note);

    dialogBody.append(top, body);

    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
  }

  function makeDetail(labelText, value) {
    const wrap = document.createElement('div');
    const l = document.createElement('p');
    l.className = 'detail-label';
    l.textContent = labelText;
    const v = document.createElement('p');
    v.className = 'detail-value';
    v.textContent = value;
    wrap.append(l, v);
    return wrap;
  }

  function makeDetailList(labelText, items) {
    const wrap = document.createElement('div');
    const l = document.createElement('p');
    l.className = 'detail-label';
    l.textContent = labelText;
    const ul = document.createElement('ul');
    ul.className = 'detail-list';
    items.forEach((t) => {
      const li = document.createElement('li');
      li.textContent = t;
      ul.appendChild(li);
    });
    wrap.append(l, ul);
    return wrap;
  }

  function goWeek(delta) {
    const idx = weekIndex[state.weekStart] + delta;
    if (idx < 0 || idx >= weekStarts.length) return;
    state.weekStart = weekStarts[idx];
    updateChrome();
    updateHash();
    renderSchedule();
  }

  function setWeek(ws) {
    if (!data.weeks[ws]) return;
    state.weekStart = ws;
    updateChrome();
    updateHash();
    renderSchedule();
  }

  function goToday() {
    const cur = findWeekByDate(todayISO);
    if (cur) {
      state.weekStart = cur;
      state.dayIndex = todayWeekday;
    } else {
      state.weekStart = data.weeks[state.weekStart] ? state.weekStart : nearestWeek();
      state.dayIndex = firstDayWithLessons(data.weeks[state.weekStart]);
    }
    state.query = '';
    searchInput.value = '';
    clearSearchBtn.hidden = true;
    updateChrome();
    updateHash();
    renderSchedule();
  }

  buildWeekSelect();
  setupInitialState();
  updateChrome();
  renderSchedule();

  prevBtn.addEventListener('click', () => goWeek(-1));
  nextBtn.addEventListener('click', () => goWeek(1));
  weekSelect.addEventListener('change', () => setWeek(weekSelect.value));
  todayBtn.addEventListener('click', goToday);

  searchInput.addEventListener('input', () => {
    state.query = searchInput.value.trim();
    clearSearchBtn.hidden = !searchInput.value;
    updateHash();
    renderSchedule();
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    state.query = '';
    clearSearchBtn.hidden = true;
    searchInput.focus();
    updateHash();
    renderSchedule();
  });

  dlg.addEventListener('click', (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside && typeof dlg.close === 'function') dlg.close();
  });

  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = (e.target && e.target.tagName ? e.target.tagName : '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (dlg.open) return;
    if (e.key === 'ArrowLeft') goWeek(-1);
    else if (e.key === 'ArrowRight') goWeek(1);
  });

  const mq = window.matchMedia('(min-width: 1080px)');
  if (typeof mq.addEventListener === 'function') {
    mq.addEventListener('change', renderSchedule);
  } else if (typeof mq.addListener === 'function') {
    mq.addListener(renderSchedule);
  }
})();
