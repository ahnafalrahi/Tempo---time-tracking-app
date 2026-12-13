import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

type Project = { id: string; name: string; color: string; createdAt: string };
type Entry = { id: string; projectId: string; description: string; startAt: string; endAt: string; duration: number };
type Timer = { projectId: string; description: string; startedAt: number | null; sessionStartedAt: number | null; elapsed: number };
type Store = { projects: Project[]; entries: Entry[]; timer: Timer };

const KEY = 'tempo.workspace.v1';
const palette = ['#2878f0', '#7f6cf2', '#33b58e', '#f0a637', '#4e9bd8', '#d56caa'];
const SCIENCE_SUBJECTS = ['Physics', 'Chemistry', 'Biology', 'Higher Mathematics'];
const SUBJECT_COLORS = ['#2878f0', '#7f6cf2', '#33b58e', '#f0a637'];
const PERIOD_KEY = 'tempo.period.v1';
const THEME_KEY = 'tempo.theme.v1';
function scienceProjects(): Project[] { return SCIENCE_SUBJECTS.map((name, i) => ({ id: `science-${i + 1}`, name, color: SUBJECT_COLORS[i], createdAt: new Date().toISOString() })); }
const initial: Store = {
  projects: scienceProjects(),
  entries: [],
  timer: { projectId: '', description: '', startedAt: null, sessionStartedAt: null, elapsed: 0 },
};

function loadStore(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Store;
    if (!Array.isArray(parsed.projects) || !Array.isArray(parsed.entries) || !parsed.timer) return initial;
    const legacyNames = ['Mobile Marketing', 'Development'];
    const cleanProjects = parsed.projects.filter((project: Project) => !legacyNames.includes(project.name));
    const projects = cleanProjects.length ? cleanProjects : scienceProjects();
    const timer = {
      ...initial.timer,
      ...parsed.timer,
      sessionStartedAt: parsed.timer.sessionStartedAt ?? parsed.timer.startedAt ?? (parsed.timer.elapsed > 0 ? Date.now() - parsed.timer.elapsed * 1000 : null),
    };
    return { projects, entries: parsed.entries, timer: { ...timer, projectId: projects.some(p => p.id === timer.projectId) ? timer.projectId : (projects[0]?.id ?? '') } };
  } catch { return initial; }
}
function uid() { return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`; }
function fmt(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map(v => String(v).padStart(2, '0')).join(':');
}
function shortDuration(seconds: number) {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60);
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}
function dayKey(date: Date) { return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`; }
function startOfWeek(date: Date) { const d = new Date(date); d.setHours(0,0,0,0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
function dateLabel(iso: string) { return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(iso)); }
function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  const shapes: Record<string, ReactNode> = {
    grid: <><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    folder: <path d="M3 7h7l2 2h9v10H3z"/>,
    chart: <><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    play: <path d="m9 6 9 6-9 6z" fill="currentColor" stroke="none"/>,
    pause: <><path d="M9 6v12M15 6v12"/></>,
    rotate: <><path d="M20 7v5h-5"/><path d="M19 12a7 7 0 1 1-2-5"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    close: <path d="m6 6 12 12M18 6 6 18"/>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"/></>,
    focus: <><path d="M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/></>,
  };
  return <svg {...common}>{shapes[name] ?? shapes.grid}</svg>;
}

export default function App() {
  const [store, setStore] = useState<Store>(loadStore);
  const [now, setNow] = useState(Date.now());
  const [focusMode, setFocusMode] = useState(false);
  const [modal, setModal] = useState<'entry' | 'project' | 'rename' | null>(null);
  const [renamingProjectId, setRenamingProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState('');
  const [entryProject, setEntryProject] = useState('');
  const [entryDescription, setEntryDescription] = useState('');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [entryHours, setEntryHours] = useState('1');
  const [entryMinutes, setEntryMinutes] = useState('0');
  const [page, setPage] = useState<'overview' | 'projects' | 'entries' | 'reports'>('overview');
  const [period, setPeriod] = useState<'month' | 'lastWeek' | 'thisWeek'>(() => (localStorage.getItem(PERIOD_KEY) as 'month' | 'lastWeek' | 'thisWeek') || 'thisWeek');
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem(THEME_KEY) === 'dark');

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(store)); }
    catch (error) { console.error('Tempo could not save to browser storage:', error); }
  }, [store]);
  useEffect(() => { document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'; localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light'); }, [darkMode]);
  useEffect(() => { localStorage.setItem(PERIOD_KEY, period); }, [period]);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const liveSeconds = store.timer.elapsed + (store.timer.startedAt ? Math.max(0, Math.floor((now - store.timer.startedAt) / 1000)) : 0);
  const projectById = useMemo(() => new Map(store.projects.map(p => [p.id, p])), [store.projects]);
  const sortedEntries = useMemo(() => [...store.entries].sort((a,b) => b.startAt.localeCompare(a.startAt)), [store.entries]);
  const today = new Date();
  const timerStart = store.timer.sessionStartedAt ?? store.timer.startedAt;
  const weekStart = startOfWeek(today);
  const lastWeekStart = new Date(weekStart); lastWeekStart.setDate(lastWeekStart.getDate() - 7);
  const monthStart = new Date(today); monthStart.setDate(monthStart.getDate() - 30); monthStart.setHours(0,0,0,0);
  const periodStart = period === 'month' ? monthStart : period === 'lastWeek' ? lastWeekStart : weekStart;
  const periodEnd = period === 'lastWeek' ? weekStart : new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const periodEntries = store.entries.filter(e => { const d = new Date(e.startAt); return d >= periodStart && d < periodEnd; });
  const periodLive = timerStart && new Date(timerStart) >= periodStart && new Date(timerStart) < periodEnd ? liveSeconds : 0;
  const periodTotal = periodEntries.reduce((n,e) => n + e.duration, 0) + periodLive;
  const todayTotal = store.entries.filter(e => dayKey(new Date(e.startAt)) === dayKey(today)).reduce((n,e) => n + e.duration, 0) + (timerStart && dayKey(new Date(timerStart)) === dayKey(today) ? liveSeconds : 0);
  const weekTotal = store.entries.filter(e => new Date(e.startAt) >= weekStart).reduce((n,e) => n + e.duration, 0) + (timerStart && new Date(timerStart) >= weekStart ? liveSeconds : 0);
  const chartStart = period === 'month' ? monthStart : periodStart;
  const chartDays = period === 'month' ? 30 : 7;
  const weekDays = Array.from({ length: chartDays }, (_, i) => {
    const date = new Date(chartStart); date.setDate(date.getDate() + i);
    const seconds = periodEntries.filter(e => dayKey(new Date(e.startAt)) === dayKey(date)).reduce((n,e) => n + e.duration, 0) + (timerStart && dayKey(new Date(timerStart)) === dayKey(date) ? liveSeconds : 0);
    return { label: period === 'month' ? date.toLocaleDateString(undefined, { day: 'numeric' }) : date.toLocaleDateString(undefined, { weekday: 'short' }), seconds };
  });
  const projectTotals = store.projects.map(p => ({ ...p, seconds: periodEntries.filter(e => e.projectId === p.id).reduce((n,e) => n + e.duration, 0) + (store.timer.projectId === p.id && periodLive ? periodLive : 0) })).sort((a,b) => b.seconds - a.seconds);
  const maxDay = Math.max(3600, ...weekDays.map(d => d.seconds));

  function updateTimer(patch: Partial<Timer>) { setStore(s => ({ ...s, timer: { ...s.timer, ...patch } })); }
  function startTimer() {
    if (!store.projects.length) { setModal('project'); return; }
    if (store.timer.startedAt) updateTimer({ elapsed: liveSeconds, startedAt: null });
    else {
      const timestamp = Date.now();
      updateTimer({ startedAt: timestamp, sessionStartedAt: store.timer.sessionStartedAt ?? timestamp });
    }
  }
  function saveTimer() {
    if (!liveSeconds) return;
    const end = Date.now();
    const start = new Date(store.timer.sessionStartedAt ?? (end - liveSeconds * 1000)).toISOString();
    setStore(s => ({ ...s, entries: [{ id: uid(), projectId: s.timer.projectId, description: s.timer.description.trim() || 'Tracked session', startAt: start, endAt: new Date(end).toISOString(), duration: liveSeconds }, ...s.entries], timer: { ...s.timer, elapsed: 0, startedAt: null, sessionStartedAt: null, description: '' } }));
  }
  function discardTimer() { if (confirm('Discard this timer session? Its time will not be saved.')) updateTimer({ elapsed: 0, startedAt: null, sessionStartedAt: null }); }
  function addProject() {
    function openRenameProject(project: Project) {
  setProjectName(project.name);
  setRenamingProjectId(project.id);
  setModal('rename');
}

function renameProject() {
  const name = projectName.trim();

  if (!name || !renamingProjectId) return;

  const duplicate = store.projects.some(
    p =>
      p.id !== renamingProjectId &&
      p.name.toLowerCase() === name.toLowerCase()
  );

  if (duplicate) {
    alert('A project with this name already exists.');
    return;
  }

  setStore(s => ({
    ...s,
    projects: s.projects.map(p =>
      p.id === renamingProjectId ? { ...p, name } : p
    ),
  }));

  setProjectName('');
  setRenamingProjectId(null);
  setModal(null);
}
    const name = projectName.trim(); if (!name || store.projects.some(p => p.name.toLowerCase() === name.toLowerCase())) return;
    const p = { id: uid(), name, color: palette[store.projects.length % palette.length], createdAt: new Date().toISOString() };
    setStore(s => ({ ...s, projects: [...s.projects, p], timer: s.projects.length ? s.timer : { ...s.timer, projectId: p.id } }));
    setProjectName(''); setModal(null);
  }
  function deleteProject(id: string) {
    if (store.timer.projectId === id && (liveSeconds > 0 || store.timer.startedAt)) { alert('Save or discard the active timer before deleting this project.'); return; }
    if (!confirm('Delete this project and all its time entries?')) return;
    setStore(s => ({ ...s, projects: s.projects.filter(p => p.id !== id), entries: s.entries.filter(e => e.projectId !== id), timer: s.timer.projectId === id ? { ...s.timer, projectId: s.projects.find(p => p.id !== id)?.id ?? '' } : s.timer }));
  }
  function addManualEntry() {
    const duration = (Number(entryHours) || 0) * 3600 + (Number(entryMinutes) || 0) * 60;
    if (!entryProject || duration <= 0) return;
    const start = new Date(`${entryDate}T12:00:00`);
    const end = new Date(start.getTime() + duration * 1000);
    setStore(s => ({ ...s, entries: [{ id: uid(), projectId: entryProject, description: entryDescription.trim() || 'Manual time entry', startAt: start.toISOString(), endAt: end.toISOString(), duration }, ...s.entries] }));
    setModal(null); setEntryDescription(''); setEntryHours('1'); setEntryMinutes('0');
  }
  function deleteEntry(id: string) { if (confirm('Delete this time entry?')) setStore(s => ({ ...s, entries: s.entries.filter(e => e.id !== id) })); }
  function openEntryModal() { if (!store.projects.length) { setModal('project'); return; } setEntryProject(store.projects[0].id); setModal('entry'); }
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';

  return <div className={`app-shell ${darkMode ? 'dark-mode' : ''}`}>
    <aside className="sidebar">
      <a className="brand" href="#overview" aria-label="Tempo home"><Icon name="clock" size={25}/></a>
      <nav className="nav-list" aria-label="Main navigation">
        <button className={`nav-item ${page === 'overview' ? 'active' : ''}`} onClick={() => setPage('overview')} title="Overview"><Icon name="grid"/></button>
        <button className={`nav-item ${page === 'entries' ? 'active' : ''}`} onClick={() => setPage('entries')} title="Time entries"><Icon name="calendar"/></button>
        <button className={`nav-item ${page === 'reports' ? 'active' : ''}`} onClick={() => setPage('reports')} title="Reports"><Icon name="chart"/></button>
        <button className={`nav-item ${page === 'projects' ? 'active' : ''}`} onClick={() => setPage('projects')} title="Projects"><Icon name="folder"/></button>
      </nav>
      <div className="sidebar-foot">LOCAL</div>
    </aside>
    <main className="main">
      <header className="topbar"><div><p className="eyebrow">{today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()}</p><h1>{greeting}.</h1><p className="subtitle">{page === 'overview' ? 'Here’s where your time went.' : page === 'projects' ? 'Organise the work you track.' : page === 'entries' ? 'Review and manage your recorded time.' : 'A clear picture of your tracked time.'}</p></div><div className="topbar-actions"><button className="theme-toggle" onClick={() => setDarkMode(v => !v)} aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}>{darkMode ? 'Light mode' : 'Dark mode'}</button><button className="new-entry" onClick={store.projects.length ? openEntryModal : () => setModal('project')}><Icon name="plus" size={16}/> {store.projects.length ? 'New entry' : 'New project'}</button></div></header>

      <section className="timer-card" id="timer">
        <div className="timer-info"><span className={`status-dot ${store.timer.startedAt ? 'running' : ''}`}/><div><label htmlFor="task-select">WHAT ARE YOU WORKING ON?</label><select id="task-select" value={store.timer.projectId} onChange={e => updateTimer({ projectId: e.target.value })} disabled={!!store.timer.startedAt || liveSeconds > 0 || !store.projects.length}><option value="">{store.projects.length ? 'Choose a project' : 'Create a project first'}</option>{store.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><input className="timer-description" placeholder="Add a task description (optional)" value={store.timer.description} onChange={e => updateTimer({ description: e.target.value })} disabled={!!store.timer.startedAt}/></div></div>
        <div className="timer-controls"><time>{fmt(liveSeconds)}</time><button className="reset-button" onClick={discardTimer} aria-label="Discard timer"><Icon name="rotate"/></button><button className="focus-button" onClick={() => setFocusMode(true)}><Icon name="focus" size={17}/> Focus</button><button className={`start-button ${store.timer.startedAt ? 'pause' : ''}`} onClick={startTimer}><Icon name={store.timer.startedAt ? 'pause' : 'play'} size={18}/>{store.timer.startedAt ? 'Pause' : 'Start'}</button><button className="submit-button" onClick={saveTimer} disabled={liveSeconds === 0}><Icon name="check" size={17}/> Save time</button></div>
      </section>

      {page === 'overview' && <>
        <section className="stats-grid"><article><div><span>Today</span><strong>{shortDuration(todayTotal)}</strong></div></article><article><div><span>{period === 'month' ? 'Past month' : period === 'lastWeek' ? 'Last week' : 'This week'}</span><strong>{shortDuration(periodTotal)}</strong></div></article><article><div><span>Daily average</span><strong>{shortDuration(Math.round(periodTotal / (period === 'month' ? 30 : 7)))}</strong></div></article><article><div><span>Time entries</span><strong>{periodEntries.length}</strong></div></article></section>
        <section className="panel graph-panel"><div className="panel-head"><div><h2>{period === 'month' ? 'Past month graph' : period === 'lastWeek' ? 'Last week graph' : 'This week graph'}</h2><p>Daily time-tracking trend</p></div><div className="graph-tools"><span className="panel-total">{shortDuration(periodTotal)}</span><select className="period-select" aria-label="Filter date period" value={period} onChange={e => setPeriod(e.target.value as 'month' | 'lastWeek' | 'thisWeek')}><option value="month">Past Month</option><option value="lastWeek">Last Week</option><option value="thisWeek">This Week</option></select></div></div><div className="line-graph-wrap"><svg className="line-graph" viewBox="0 0 800 190" role="img" aria-label="Line graph of tracked time by day"><line x1="20" y1="150" x2="780" y2="150" className="graph-axis"/><line x1="20" y1="95" x2="780" y2="95" className="graph-gridline"/><line x1="20" y1="40" x2="780" y2="40" className="graph-gridline"/><polyline className="graph-line" points={weekDays.map((d,i) => `${weekDays.length === 1 ? 400 : 20 + i * (760 / (weekDays.length - 1))},${150 - (d.seconds / maxDay) * 120}`).join(' ')}/>{weekDays.map((d,i) => <circle key={`${d.label}-${i}`} className="graph-point" cx={weekDays.length === 1 ? 400 : 20 + i * (760 / (weekDays.length - 1))} cy={150 - (d.seconds / maxDay) * 120} r="4"/>)}</svg><div className="graph-labels">{weekDays.map((d,i) => <span key={`${d.label}-${i}`}>{period === 'month' && i % 5 !== 0 && i !== weekDays.length - 1 ? '' : d.label}</span>)}</div></div></section>
        <section className="content-grid"><article className="panel chart-panel"><div className="panel-head"><div><h2>{period === 'month' ? 'Past month chart' : period === 'lastWeek' ? 'Last week chart' : 'This week chart'}</h2><p>Daily tracked time by bar</p></div><span className="panel-total">{shortDuration(periodTotal)}</span></div><div className="bar-chart">{weekDays.map((d,i) => <div className="bar-column" key={d.label}><span className="bar-value">{d.seconds ? shortDuration(d.seconds) : '—'}</span><div className="bar-track"><div className="bar-fill" style={{height: `${Math.max(d.seconds ? 3 : 0, d.seconds / maxDay * 100)}%`}}/></div><span className="bar-day">{d.label}</span></div>)}</div></article>
          <article className="panel project-panel"><div className="panel-head"><div><h2>Project breakdown</h2><p>Time in the selected period</p></div><button className="text-link" onClick={() => setPage('projects')}>Manage</button></div><div className="project-list">{projectTotals.length ? projectTotals.map(p => <div key={p.id}><div className="project-meta"><i className="project-dot" style={{background:p.color}}/><strong>{p.name}</strong><span>{shortDuration(p.seconds)}</span></div><div className="progress"><span style={{width:`${weekTotal ? Math.min(100, p.seconds / Math.max(1,...projectTotals.map(x=>x.seconds))*100) : 0}%`,background:p.color}}/></div></div>) : <p className="empty-state">Create a project to start tracking time.</p>}</div></article></section>
        <section className="panel recent-panel"><div className="panel-head"><div><h2>Recent time entries</h2><p>Your latest saved sessions</p></div><button className="text-link" onClick={() => setPage('entries')}>View all</button></div><EntryList entries={sortedEntries.filter(e => periodEntries.some(pe => pe.id === e.id)).slice(0,5)} projectById={projectById} onDelete={deleteEntry}/></section>
      </>}

      {page === 'projects' && <section className="panel page-panel"><div className="panel-head"><div><h2>Your projects</h2><p>{store.projects.length} projects · totals based on saved entries</p></div><button className="new-entry" onClick={() => setModal('project')}><Icon name="plus" size={15}/> Add project</button></div><div className="managed-projects">{store.projects.map(p => { const seconds = projectTotals.find(x => x.id === p.id)?.seconds ?? 0; return <div className="managed-project" key={p.id}><i className="project-dot" style={{background:p.color}}/><div><strong>{p.name}</strong><span>{store.entries.filter(e=>e.projectId===p.id).length} entries</span></div><b>{shortDuration(seconds)}</b><button className="icon-danger" onClick={() => deleteProject(p.id)} aria-label={`Delete ${p.name}`}><Icon name="trash" size={16}/></button></div>; })}{!store.projects.length && <p className="empty-state">No projects yet. Add one to get started.</p>}</div></section>}

      {page === 'entries' && <section className="panel recent-panel page-panel"><div className="panel-head"><div><h2>All time entries</h2><p>{periodEntries.length} sessions in selected period</p></div><button className="new-entry" onClick={openEntryModal}><Icon name="plus" size={15}/> New entry</button></div><EntryList entries={sortedEntries.filter(e => periodEntries.some(pe => pe.id === e.id))} projectById={projectById} onDelete={deleteEntry}/></section>}

      {page === 'reports' && <><section className="stats-grid"><article><div><span>Total tracked</span><strong>{shortDuration(periodTotal)}</strong></div></article><article><div><span>This week</span><strong>{shortDuration(weekTotal)}</strong></div></article><article><div><span>Projects</span><strong>{store.projects.length}</strong></div></article><article><div><span>Sessions</span><strong>{periodEntries.length}</strong></div></article></section><section className="panel chart-panel report-panel"><div className="panel-head"><div><h2>Time by project</h2><p>Totals in the selected period</p></div></div>{projectTotals.map(p => <div className="report-row" key={p.id}><div className="project-meta"><i className="project-dot" style={{background:p.color}}/><strong>{p.name}</strong><span>{shortDuration(p.seconds)}</span></div><div className="progress"><span style={{width:`${projectTotals.length ? p.seconds / Math.max(1,...projectTotals.map(x=>x.seconds))*100 : 0}%`,background:p.color}}/></div></div>)}</section></>}
    </main>

    {focusMode && <div className="focus-overlay"><button className="focus-close" onClick={() => setFocusMode(false)}><Icon name="close"/> Exit focus</button><div className="focus-content"><span className={`focus-status ${store.timer.startedAt ? 'active' : ''}`}>{store.timer.startedAt ? 'SESSION IN PROGRESS' : 'READY WHEN YOU ARE'}</span><p>{projectById.get(store.timer.projectId)?.name ?? 'Choose a project'}</p><time>{fmt(liveSeconds)}</time><div className="focus-actions"><button className="focus-reset" onClick={discardTimer}><Icon name="rotate"/></button><button className={`focus-start ${store.timer.startedAt ? 'pause' : ''}`} onClick={startTimer}><Icon name={store.timer.startedAt ? 'pause' : 'play'}/>{store.timer.startedAt ? 'Pause timer' : 'Start timer'}</button><button className="focus-submit" onClick={saveTimer} disabled={!liveSeconds}>Save session</button></div><span className="focus-hint">Stay present. Your time is saved only when you choose Save time.</span></div></div>}

    {modal && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null); }}><form className="modal-card" onSubmit={e => { e.preventDefault(); modal === 'project' ? addProject() : addManualEntry(); }}><div className="modal-head"><div><h2>{modal === 'project' ? 'Create a project' : 'Add time entry'}</h2><p>{modal === 'project' ? 'Give your work a name.' : 'Record time you tracked outside the timer.'}</p></div><button type="button" className="icon-button" onClick={() => setModal(null)} aria-label="Close"><Icon name="close"/></button></div>
      {modal === 'project' ? <label className="field-label">Project name<input autoFocus value={projectName} onChange={e => setProjectName(e.target.value)} placeholder="e.g. Portfolio website" maxLength={60} required/></label> : <><label className="field-label">Project<select value={entryProject} onChange={e => setEntryProject(e.target.value)} required>{store.projects.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label><label className="field-label">Description<input value={entryDescription} onChange={e => setEntryDescription(e.target.value)} placeholder="What did you work on?" maxLength={100}/></label><label className="field-label">Date<input type="date" value={entryDate} max={new Date().toISOString().slice(0,10)} onChange={e => setEntryDate(e.target.value)} required/></label><div className="duration-fields"><label className="field-label">Hours<input type="number" min="0" max="23" value={entryHours} onChange={e => setEntryHours(e.target.value)}/></label><label className="field-label">Minutes<input type="number" min="0" max="59" value={entryMinutes} onChange={e => setEntryMinutes(e.target.value)}/></label></div></>}
      <div className="modal-actions"><button type="button" className="cancel-button" onClick={() => setModal(null)}>Cancel</button><button type="submit" className="start-button">{modal === 'project' ? 'Create project' : 'Save entry'}</button></div></form></div>}
  </div>;
}

function EntryList({ entries, projectById, onDelete }: { entries: Entry[]; projectById: Map<string, Project>; onDelete: (id: string) => void }) {
  if (!entries.length) return <div className="empty-state">No time entries yet. Start the timer or add an entry manually.</div>;
  return <div className="entries">{entries.map(e => { const p = projectById.get(e.projectId); return <div className="entry" key={e.id}><span className="entry-mark" style={{background:p?.color ?? '#aaa'}}/><div className="entry-title"><strong>{e.description || 'Tracked session'}</strong><span>{p?.name ?? 'Deleted project'}</span></div><span className="entry-date">{dateLabel(e.startAt)}</span><span className="entry-time">{shortDuration(e.duration)}</span><button onClick={() => onDelete(e.id)} aria-label="Delete entry"><Icon name="trash" size={15}/></button></div>; })}</div>;
}
