const get = id => document.getElementById(id);
const timezone = {timeZone: 'Asia/Taipei'};
const number = new Intl.NumberFormat('zh-TW');
const departments = {management: '管理層', development: '開發團隊', content: '影音內容部門'};
const roles = {jarvis: '賈維斯', senku: '千空', thor: '胖肚子索爾'};
const seats = {jarvis: 20, senku: 50, thor: 80};

// Draw original silhouettes on 32-pixel canvases once per load.
const pixels = {
  jarvis: [
    ['#193247', 9, 4, 14, 15], ['#326482', 7, 7, 18, 9], ['#0d263b', 10, 8, 12, 7],
    ['#73f4ff', 11, 10, 4, 2], ['#73f4ff', 17, 10, 4, 2], ['#48a7b7', 13, 16, 6, 2],
    ['#182f47', 6, 19, 20, 10], ['#3385a1', 8, 21, 16, 6], ['#90fff2', 14, 21, 4, 4],
    ['#193247', 9, 28, 5, 4], ['#193247', 18, 28, 5, 4],
  ],
  senku: [
    ['#354e39', 7, 5, 18, 13], ['#749956', 7, 2, 4, 9], ['#bad57c', 11, 0, 5, 10],
    ['#9dc568', 16, 4, 5, 8], ['#bfdc8a', 21, 2, 4, 8], ['#ecc49b', 10, 10, 13, 9],
    ['#362d32', 12, 12, 3, 2], ['#362d32', 18, 12, 3, 2], ['#a86552', 15, 16, 4, 1],
    ['#504633', 6, 19, 20, 9], ['#eedab0', 9, 19, 14, 8], ['#b67c39', 14, 19, 4, 9],
    ['#3d4436', 9, 28, 5, 4], ['#3d4436', 18, 28, 5, 4],
  ],
  thor: [
    ['#815732', 9, 3, 15, 15], ['#cca25f', 8, 4, 17, 7], ['#ebc17a', 8, 9, 3, 9],
    ['#efc396', 11, 8, 11, 8], ['#433233', 12, 11, 3, 2], ['#433233', 18, 11, 3, 2],
    ['#ad753d', 11, 14, 11, 6], ['#f0c575', 13, 16, 7, 2],
    ['#743f4a', 5, 19, 22, 9], ['#ab6670', 7, 23, 18, 7], ['#f2be82', 3, 23, 5, 4],
    ['#f2be82', 25, 23, 4, 4], ['#47333d', 8, 29, 6, 3], ['#47333d', 18, 29, 6, 3],
  ],
};
for (const [id, shapes] of Object.entries(pixels)) {
  const canvas = get(id).querySelector('canvas').getContext('2d');
  for (const [color, ...rect] of shapes) {
    canvas.fillStyle = color;
    canvas.fillRect(...rect);
  }
}

function line(parent, tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  parent.append(element);
  return element;
}

function reportTime(value) {
  if (!value) return '時間未回報';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value + '（僅日期）';
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toLocaleString('zh-TW', timezone) : '時間未回報';
}

function newestFirst(a, b) {
  const stamp = value => Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T00:00:00+08:00' : value) || 0;
  return stamp(b.date) - stamp(a.date);
}

function meter(parent, value, label) {
  const bar = line(parent, 'progress', '');
  bar.max = 100;
  bar.value = value;
  bar.setAttribute('aria-label', label);
  return bar;
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
async function walk(actor, from, to, returning) {
  const seat = seats[from];
  const destination = seats[to] + (seat < seats[to] ? -12 : 12);
  const path = [{left: seat + '%', top: '53%'}, {left: seat + '%', top: '82%'},
    {left: destination + '%', top: '82%'}];
  if (returning) path.reverse();
  actor.classList.add('walking');
  const animation = actor.animate(path, {duration: reducedMotion.matches ? 0 : 760, fill: 'both'});
  try {
    await animation.finished;
    Object.assign(actor.style, path.at(-1));
  } finally {
    animation.cancel();
    actor.classList.remove('walking');
  }
}

const pendingEvents = [];
const visibleEvents = new Set();
let playing = false;
async function playEvents() {
  if (playing || document.hidden) return;
  playing = true;
  const speech = get('speech');
  try {
    while (pendingEvents.length && !document.hidden) {
      const {from, to, text} = pendingEvents.shift();
      const actor = get(from);
      await walk(actor, from, to, false);
      actor.classList.add('visiting');
      speech.style.setProperty('--tail', seats[to] > 50 ? '76%' : seats[to] < 50 ? '22%' : '48%');
      speech.textContent = roles[from] + ' → ' + roles[to] + '：' + text;
      speech.hidden = false;
      await new Promise(resolve => setTimeout(resolve, 4600));
      speech.hidden = true;
      actor.classList.remove('visiting');
      await walk(actor, from, to, true);
    }
  } finally {
    playing = false;
  }
}

function enqueueOfficeEvents(projects) {
  const roleId = name => Object.keys(roles).find(id => roles[id] === name) || (name === '你' ? 'thor' : null);
  const events = [];
  for (const project of projects) {
    for (const item of project.decisions || []) {
      events.push({from: 'jarvis', to: 'thor', text: project.name + ' 待你決定：' + item.text, date: item.date});
    }
    for (const item of project.handoffs || []) {
      const from = roleId(item.from);
      const to = roleId(item.to);
      if (from && to && from !== to) events.push({from, to, text: project.name + '：' + item.text, date: item.date});
    }
    if (project.owner === roles.senku && project.next) {
      events.push({from: 'jarvis', to: 'senku', text: project.name + ' 的下一步「' + project.next + '」進度如何？',
        date: project.updated});
    }
  }
  events.sort(newestFirst);
  const log = get('conversation');
  const recent = events.slice(0, 20);
  const signature = JSON.stringify(recent);
  if (log.dataset.events !== signature) {
    log.dataset.events = signature;
    log.replaceChildren();
    for (const event of recent) {
      const row = line(log, 'li', '');
      line(row, 'small', reportTime(event.date));
      line(row, 'div', roles[event.from] + ' → ' + roles[event.to] + '：' + event.text);
    }
    log.scrollTop = 0;
  }
  get('conversation-empty').hidden = !!recent.length;
  for (const event of recent.slice(0, 12).reverse()) {
    const key = JSON.stringify(event);
    if (visibleEvents.has(key)) continue;
    visibleEvents.add(key);
    pendingEvents.push(event);
  }
  if (!visibleEvents.size) get('conversation-empty').textContent = '目前沒有需協調的回報';
  void playEvents();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) void playEvents(); });

async function fetchData(route) {
  const result = await fetch(route, {cache: 'no-store'});
  if (!result.ok) throw new Error('HTTP ' + result.status);
  return result.json();
}

const projectTrack = get('projects');
const projectPager = [get('previous-project'), get('next-project')];
function updatePager() {
  projectPager[0].disabled = projectTrack.scrollLeft < 2;
  projectPager[1].disabled = projectTrack.scrollLeft + projectTrack.clientWidth >= projectTrack.scrollWidth - 2;
}
projectTrack.addEventListener('scroll', updatePager, {passive: true});
window.addEventListener('resize', updatePager);
projectPager.forEach((button, index) => button.onclick = () => {
  const card = projectTrack.querySelector('article');
  if (card) projectTrack.scrollBy({
    left: (card.offsetWidth + 10) * (index ? 1 : -1),
    behavior: reducedMotion.matches ? 'auto' : 'smooth',
  });
});

let handoffs = [];
function renderHandoffs() {
  const target = get('handoffs');
  const role = get('handoff-role').value;
  const byProject = get('handoff-order').value === 'project';
  const entries = handoffs.filter(row => !role || row.from === role || row.to === role)
    .sort((a, b) => (byProject ? a.project.localeCompare(b.project, 'zh-TW') : 0)
      || (b.date || '').localeCompare(a.date || ''));
  target.replaceChildren();
  if (!entries.length) line(target, 'p', '尚無交棒紀錄');
  for (const row of entries) {
    const card = line(target, 'article', '');
    line(card, 'strong', row.from + (row.to ? ' → ' + row.to : ''));
    line(card, 'p', row.text);
    line(card, 'small', [row.project, row.kind, row.date].filter(Boolean).join(' · '));
    if (row.artifact) line(card, 'p', row.artifact);
  }
}
get('handoff-order').onchange = renderHandoffs;
get('handoff-role').onchange = renderHandoffs;

function renderReports(projects, cycle) {
  const decisions = get('decisions');
  decisions.replaceChildren();
  const items = projects.flatMap(project => (project.decisions || []).map(row => ({...row, project: project.name})));
  items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if (!items.length) line(decisions, 'p', '目前沒有待決事項回報');
  for (const row of items) {
    const card = line(decisions, 'article', '');
    line(card, 'small', [row.project, row.owner, row.date].filter(Boolean).join(' · '));
    line(card, 'p', row.text);
  }

  handoffs = projects.flatMap(project => (project.handoffs || []).map(row => ({...row, project: project.name})));
  const filter = get('handoff-role');
  const previousRole = filter.value;
  filter.replaceChildren(new Option('全部', ''));
  const roles = [...new Set(handoffs.flatMap(row => [row.from, row.to]).filter(Boolean))].sort();
  for (const role of roles) filter.add(new Option(role, role));
  if (roles.includes(previousRole)) filter.value = previousRole;
  renderHandoffs();

  const costs = get('costs');
  costs.replaceChildren();
  line(costs, 'p', cycle.start + ' 至 ' + cycle.end + ' 前 · 來源為各專案回報');
  const reported = projects.filter(project => project.costDetails?.length);
  if (!reported.length) line(costs, 'p', '本期尚無外接 API 費用回報');
  for (const project of reported) {
    const card = line(costs, 'article', '');
    line(card, 'h3', project.name);
    for (const [currency, days] of Object.entries(project.costDaily)) {
      line(card, 'p', currency + ' ' + project.apiCosts[currency] + ' · 每日淨額');
      const chart = line(card, 'div', '');
      chart.className = 'cost-chart';
      chart.setAttribute('aria-hidden', 'true');
      const values = Object.values(days).map(Number);
      const max = Math.max(...values.map(Math.abs), 1e-12);
      for (let day = Date.parse(cycle.start); day < Date.parse(cycle.end); day += 86400000) {
        const date = new Date(day).toISOString().slice(0, 10);
        const amount = days[date];
        const bar = line(chart, 'span', '');
        bar.title = date + (amount == null ? ' · 無回報' : ' · ' + currency + ' ' + amount);
        bar.style.height = amount == null ? '0' : Math.abs(Number(amount)) / max * 100 + '%';
        if (Number(amount) < 0) bar.style.background = 'var(--red)';
      }
    }
    const scroll = line(card, 'div', '');
    scroll.className = 'cost-scroll';
    const table = line(scroll, 'table', '');
    const header = line(line(table, 'thead', ''), 'tr', '');
    for (const label of ['日期', '供應商', '項目', '模式', '金額']) line(header, 'th', label).scope = 'col';
    const body = line(table, 'tbody', '');
    for (const entry of project.costDetails) {
      const row = line(body, 'tr', '');
      for (const value of [[entry.date, entry.time].filter(Boolean).join(' '),
        entry.provider, entry.item, entry.mode, entry.currency + ' ' + entry.amount]) {
        line(row, 'td', value || '—');
      }
    }
  }
}

let projectRequest;
function updateProjects() {
  projectRequest ??= loadProjects().finally(() => { projectRequest = null; });
  return projectRequest;
}
async function loadProjects() {
  const notice = get('project-notice');
  notice.textContent = '正在讀取專案回報';
  try {
    const {projects, cycle, checked} = await fetchData('./status-demo.json');
    const container = get('projects');
    container.replaceChildren();
    projects.sort((a, b) => newestFirst({date: a.updated}, {date: b.updated}));
    const studio = projects.find(project => project.version);
    const today = checked.slice(0, 10);
    budgetData = studio ? {project: studio, cycle, today} : null;
    renderCalendar();
    renderBudget();
    for (const project of projects) {
      const card = line(container, 'article', '');
      line(card, 'small', departments[project.department] || project.department);
      line(card, 'h3', project.name);
      line(card, 'p', '進度：' + project.state + (project.progress == null ? '' : ' · ' + project.progress + '%'));
      if (project.progress != null) meter(card, project.progress, project.name + '進度');
      if (project.next) line(card, 'p', '下一步：' + project.next);
      renderPeople(card, project);
      if (project.updated) line(card, 'small', '更新於 ' + reportTime(project.updated));
      if (project.steps?.length) {
        const complete = project.steps.filter(step => step.state === 'done').length;
        const segments = line(card, 'div', '');
        segments.className = 'steps';
        segments.setAttribute('aria-hidden', 'true');
        for (const step of project.steps) {
          const segment = line(segments, 'span', '');
          if (step.state === 'done') segment.className = 'done';
        }
        line(card, 'p', '完成 ' + complete + ' / ' + project.steps.length + ' 步 · ' + Math.round(100 * complete / project.steps.length) + '%');
        const details = line(card, 'details', '');
        line(details, 'summary', '步驟細節');
        const list = line(details, 'ol', '');
        for (const step of project.steps) line(list, 'li', (step.state === 'done' ? '已完成 · ' : '待完成 · ') + step.title + (step.completedAt ? ' · ' + reportTime(step.completedAt) : ''));
      }
      if (project.updates?.length) {
        const updates = line(card, 'details', '');
        updates.open = true;
        line(updates, 'summary', '更新紀錄');
        const list = line(updates, 'ol', '');
        for (const update of [...project.updates].sort(newestFirst)) {
          line(list, 'li', reportTime(update.date) + ' · ' + update.progress + '% · ' + update.text);
        }
      }
      renderProjectUsage(card, project, cycle, today);
      const costs = Object.entries(project.apiCosts || {});
      line(card, 'p', '外接 API 費用：' + (costs.length ? costs.map(([currency, amount]) => currency + ' ' + amount).join(' / ') : '尚未回報'));
    }
    if (!projects.length) line(container, 'p', '尚無專案');
    updatePager();
    renderReports(projects, cycle);
    enqueueOfficeEvents(projects);
    notice.textContent = '用量及費用期間：' + cycle.start + ' 至 ' + cycle.end + ' 前（台北時間）';
    get('cycle').textContent = cycle.start + ' 至 ' + cycle.end + ' 續訂前';
  } catch {
    notice.textContent = '專案回報讀取失敗。若已有資料，仍是上次讀取結果。';
    for (const id of ['decisions', 'handoffs', 'costs']) {
      const target = get(id);
      if (target.textContent === '正在讀取專案回報') target.textContent = '專案回報讀取失敗';
    }
  }
}

let budgetData = null;
let officialFiveHourUsed = null;
const dayMs = 86400000;
const dayOffset = (start, end) => (Date.parse(end) - Date.parse(start)) / dayMs;
const dateAt = (start, offset) => new Date(Date.parse(start) + offset * dayMs).toISOString().slice(0, 10);
const percent = new Intl.NumberFormat('zh-TW', {style: 'percent', maximumFractionDigits: 2});

function budgetPercent(tokens, allowance) {
  return tokens != null && allowance > 0 ? percent.format(tokens / allowance) : null;
}

function currentBudget() {
  const version = budgetData?.project.version;
  const tokensPerPoint = version?.weeklyReferenceTokens / version?.weeklyReferencePoints;
  const total = Math.round(tokensPerPoint / 10) * 1000 * 4;
  return Number.isSafeInteger(total) && total > 0 ? total : null;
}

function tokensBetween(project, start, end) {
  const days = Object.entries(project.dailyTokens || {}).filter(([date]) => date >= start && date < end);
  return days.length ? days.reduce((sum, [, tokens]) => sum + tokens, 0) : null;
}

function periodAllowance(project, cycle, start, days, budget) {
  if (budget == null) return null;
  const offset = dayOffset(cycle.start, start);
  if (offset < 28) return budget * days / 28;
  // All tail days share the balance available at the start of the selected period.
  return Math.max(0, budget - (tokensBetween(project, cycle.start, start) ?? 0));
}

function renderPeople(card, project) {
  const people = [...new Set([project.owner, ...(project.members || [])].filter(Boolean))];
  const list = line(card, 'ul', '');
  list.className = 'project-people';
  list.setAttribute('aria-label', '專案人員');
  if (!people.length) line(list, 'li', '人員未回報');
  for (const name of people) {
    const person = line(list, 'li', '');
    const role = Object.keys(roles).find(id => roles[id] === name)
      || ({'石神千空': 'senku', '千空（石神千空）': 'senku', '藤真': 'jarvis', '你': 'thor'})[name];
    if (role && Object.hasOwn(pixels, role)) {
      const avatar = line(person, 'canvas', '');
      avatar.width = avatar.height = 24;
      avatar.getContext('2d').drawImage(get(role).querySelector('canvas'), 4, 0, 24, 24, 0, 0, 24, 24);
      avatar.setAttribute('aria-hidden', 'true');
    } else {
      const avatar = line(person, 'span', Array.from(name)[0]);
      avatar.className = 'initial-avatar';
      avatar.setAttribute('aria-hidden', 'true');
    }
    line(person, 'span', name + (name === project.owner ? '（負責人）' : ''));
  }
}

function renderProjectUsage(card, project, cycle, today) {
  const stats = line(card, 'dl', '');
  stats.className = 'project-usage';
  const weekStart = dateAt(cycle.start, Math.floor(dayOffset(cycle.start, today) / 7) * 7);
  const weekEnd = [dateAt(weekStart, 7), cycle.end].sort()[0];
  const rows = [
    ['今日用量', today, dateAt(today, 1), tokensBetween(project, today, dateAt(today, 1))],
    ['本週用量', weekStart, weekEnd, tokensBetween(project, weekStart, weekEnd)],
    ['本期用量', cycle.start, cycle.end, project.tokens],
  ].map(([label, start, end, tokens]) => {
    const row = line(stats, 'div', '');
    line(row, 'dt', label);
    line(row, 'small', start === today && dayOffset(start, end) === 1
      ? start : start + '～' + dateAt(end, -1));
    return {output: line(row, 'dd', ''), start, days: dayOffset(start, end), tokens};
  });
  const budget = currentBudget();
  for (const [index, {output, start, days, tokens}] of rows.entries()) {
    const allowance = index === 2 ? budget
      : periodAllowance(budgetData?.project || project, cycle, start, days, budget);
    const ratio = budget == null ? '規劃預算未知' : tokens == null ? '百分比未知'
      : budgetPercent(tokens, allowance)
      ?? (tokens > 0 ? '已超額（預算為 0）' : '—（預算為 0）');
    output.textContent = (tokens == null ? '用量未知' : '已用 ' + number.format(tokens) + ' tokens')
      + (allowance == null ? '' : ' / 預算 ' + number.format(Math.round(allowance)))
      + ' · ' + ratio;
  }
}

let calendarSelection;
function renderCalendar() {
  const calendar = get('usage-calendar');
  const detail = get('calendar-detail');
  if (!budgetData) {
    calendar.textContent = '用量資料待更新';
    detail.textContent = '';
    return;
  }
  const focused = document.activeElement?.dataset?.period;
  const {project, cycle, today} = budgetData;
  if (calendarSelection?.cycle !== cycle.start) {
    calendarSelection = {cycle: cycle.start, key: today};
  }
  calendar.replaceChildren();
  const budget = currentBudget();
  const totalDays = dayOffset(cycle.start, cycle.end);

  function addPeriod(row, key, label, start, length, className) {
    const end = dateAt(start, length);
    const tokens = tokensBetween(project, start, end);
    const allowance = periodAllowance(project, cycle, start, length, budget);
    const button = line(row, 'button', label);
    button.type = 'button';
    button.className = className;
    button.dataset.period = key;
    const range = length === 1 ? start : start + '～' + dateAt(end, -1);
    button.setAttribute('aria-label', className === 'calendar-week' ? label + ' ' + range : range);
    if (start === today && className === 'calendar-day') button.setAttribute('aria-current', 'date');
    const future = start > today;
    const over = tokens != null && allowance != null && tokens > allowance;
    if (!future && over) {
      button.classList.add('over-budget');
      const mark = line(button, 'span', '!');
      mark.setAttribute('aria-hidden', 'true');
      button.setAttribute('aria-label', button.getAttribute('aria-label') + '，超過預算');
    }
    function select() {
      calendarSelection.key = key;
      for (const other of calendar.querySelectorAll('button')) {
        other.setAttribute('aria-pressed', String(other === button));
      }
      const used = future ? '尚未開始' : tokens == null ? '用量未知（無可歸屬紀錄）' : '已用 ' + number.format(tokens) + ' tokens';
      const planned = allowance == null ? '規劃預算未知' : '預期 ' + number.format(Math.round(allowance)) + ' tokens';
      const comparison = future || tokens == null || allowance == null ? ''
        : over ? ' · 超出預期 ' + number.format(Math.ceil(tokens - allowance)) + ' tokens' : ' · 未超過預期';
      const ratio = future ? null : budgetPercent(tokens, allowance);
      detail.textContent = range + ' · ' + used + ' · ' + planned
        + (ratio == null ? '' : ' · 已用預算 ' + ratio) + comparison;
    }
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', select);
    if (calendarSelection.key === key) return select;
    return null;
  }

  let select;
  for (let offset = 0; offset < totalDays; offset += 7) {
    const days = Math.min(7, totalDays - offset);
    const row = line(calendar, 'div', '');
    row.className = 'calendar-row calendar-color-' + offset / 7;
    const start = dateAt(cycle.start, offset);
    select = addPeriod(row, 'week-' + start, offset < 28 ? '第 ' + (offset / 7 + 1) + ' 週' : '尾段',
      start, days, 'calendar-week') || select;
    for (let day = 0; day < days; day++) {
      const date = dateAt(start, day);
      select = addPeriod(row, date, Number(date.slice(5, 7)) + '/' + Number(date.slice(8)),
        date, 1, 'calendar-day') || select;
    }
  }
  select?.();
  if (focused) calendar.querySelector('[data-period="' + focused + '"]')?.focus();
}

function renderBudget() {
  const output = get('budget-status');
  const budget = currentBudget();
  get('budget-total').textContent = budget == null ? '本期規劃預算未知'
    : '本期規劃預算 ' + number.format(budget) + ' tokens（依用量參考粗估）';
  const versionStatus = get('version-status');
  output.replaceChildren();
  versionStatus.textContent = '';
  const reference = get('usage-reference');
  reference.textContent = '';
  line(output, 'span', '第 1–4 週各 25% · 每天 25% ÷ 7（約 3.57%） · 週期尾天沿用餘額');
  if (!budgetData) return;
  const {project, cycle} = budgetData;
  const {version} = project;
  if (budget != null) {
    reference.textContent = '示範週預算換算：'
      + number.format(version.weeklyReferenceTokens) + ' tokens 對應示範週額度 '
      + version.weeklyReferencePoints + ' 個百分點，推算每週約 '
      + number.format(budget / 4) + ' tokens。以四週推算本期規劃預算。';
  }
  const due = project.versionTokens >= version.tokenLimit;
  const highUsage = officialFiveHourUsed >= version.fiveHourThreshold;
  versionStatus.textContent = version.name + ' · ' + number.format(project.versionTokens)
    + ' / ' + number.format(version.tokenLimit) + ' tokens'
    + ' · 示範 5 小時換版門檻 ' + version.fiveHourThreshold + '%'
    + (due || highUsage ? ' · 已達門檻，本批交付後，下一批開新版本對話' : ' · 繼續本版本');
  if (budget == null) return;
  const day = dayOffset(cycle.start, budgetData.today) + 1;
  const allowance = Math.min(day, 28) * budget / 28;
  const fmt = value => number.format(Math.round(value));
  line(output, 'br', '');
  if (project.tokens == null) {
    line(output, 'span', '本期用量未知（無可歸屬紀錄）');
  } else {
    const balance = allowance - project.tokens;
    line(output, 'span', '截至今日累計額度 ' + fmt(allowance)
      + ' · ' + (balance < 0 ? '累計超額 ' : '已釋出餘額 ') + fmt(Math.abs(balance))
      + ' · 全期' + (budget < project.tokens ? '超額 ' : '剩餘 ') + fmt(Math.abs(budget - project.tokens)) + ' tokens');
  }
  line(output, 'br', '');
  line(output, 'span', '來源為公開展示資料，日界與訂閱週期採台北時間。');
}

function renderUsage(windows) {
  officialFiveHourUsed = windows.find(window => window.bucket === 'codex' && window.minutes === 300)?.used ?? null;
  renderBudget();
  const container = get('usage');
  container.replaceChildren();
  const codex = windows.filter(window => window.bucket === 'codex');
  const extra = windows.filter(window => window.bucket !== 'codex' || ![300, 10080].includes(window.minutes));
  const selected = [300, 10080].map(minutes => codex.find(window => window.minutes === minutes)
    || {bucket: 'codex', minutes});
  for (const window of [...selected, ...extra]) {
    const label = ({300: '5 小時用量上限', 10080: '每週上限'})[window.minutes]
      || (window.minutes ? window.minutes + ' 分鐘額度' : '額度視窗');
    const card = line(container, 'article', '');
    line(card, 'h3', label + (window.bucket === 'codex' ? '' : ' · ' + window.bucket));
    if (typeof window.used !== 'number') {
      line(card, 'p', '剩餘：未知');
      continue;
    }
    const remaining = Math.max(0, 100 - window.used);
    const bar = meter(card, window.used, label + '已用');
    const level = window.used >= 80 ? '紅燈' : window.used >= 60 ? '黃燈' : '綠燈';
    bar.className = window.used >= 80 ? 'red' : window.used >= 60 ? 'amber' : '';
    line(card, 'p', '剩餘 ' + number.format(remaining) + '% · 已用 ' + number.format(window.used) + '% · ' + level);
    if (window.reset) line(card, 'small', '重設 ' + new Date(window.reset * 1000).toLocaleString('zh-TW', timezone));
  }
}

async function updateUsage() {
  const notice = get('notice');
  notice.textContent = '正在讀取官方額度';
  try {
    const data = await fetchData('./usage-demo.json');
    renderUsage(data.usage);
    get('plan').textContent = data.plan ? '方案 · ' + data.plan : 'Codex CLI';
    get('credits').textContent = '點數：' + (data.unlimited ? '無上限' : (data.credits ?? '未知'));
    const checked = new Date(data.checked).toLocaleString('zh-TW', timezone);
    notice.textContent = data.error ? data.error + ' 最後嘗試 ' + checked : '官方額度更新於 ' + checked;
  } catch {
    renderUsage([]);
    get('plan').textContent = 'Codex CLI';
    get('credits').textContent = '點數：未知';
    notice.textContent = '公開版無法讀取官方額度。';
  }
}

async function refresh() {
  get('refresh').disabled = true;
  await Promise.all([updateProjects(), updateUsage()]);
  get('refresh').disabled = false;
}
renderUsage([]);
get('refresh').onclick = refresh;
window.addEventListener('pageshow', refresh);
setInterval(() => { if (!document.hidden) void updateProjects(); }, 30000);
