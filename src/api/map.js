
// Normalizers from API resources to the shapes pages render.
// Written against the contract and checked against live responses where an
// account allowed it; every mapper is defensive (several candidate field names, safe defaults).

export const arr = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data; // {success, data:[...]} or paginated {data:[...]}
  if (Array.isArray(payload?.data?.data)) return payload.data.data; // {success, data:{data:[...], links, meta}} (Laravel paginator)
  return [];
};

export const person = (u, j = 0) => ({ id: u?.id ?? j, name: u?.name ?? '', avatar: photo(u) });
export const photo = (u) => u?.avatar_url || u?.avatar || u?.photo_url || null; // no stock photo: callers show initials

const cap = (v) => (typeof v === 'string' && v ? v.charAt(0).toUpperCase() + v.slice(1) : v);

// "2026-11-24T15:21:00+00:00" -> "Nov 24, 2026, 5:21 PM" (viewer-local).
// Returns the original string when it does not parse - never a guessed date.
export const formatDateTime = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};

// "5m ago" style label from an ISO timestamp; falls back to the original text.
export const timeAgo = (iso) => {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return iso ? String(iso) : '';
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return formatDateTime(iso);
};

export function mapProject(p, i = 0) {
  return {
    id: p.id ?? i,
    name: p.name ?? p.title ?? 'Untitled project',
    members: arr(p.members).map((m, j) => person(m, j + 1)),
    teams: arr(p.teams).map((t) => t.name ?? t).join(', ') || p.team || '—',
    description: p.description ?? '',
    priority: cap(p.priority ?? 'Medium'),
    status: p.status ?? 'active',
    progress: p.progress_percentage ?? p.progress ?? null,
    due: p.deadline ?? p.due_date ?? p.end_date ?? '',
    start: p.start_date ?? p.start ?? '',
    deadline: p.deadline ?? p.due_date ?? p.end_date ?? '',
    files: p.files_count ?? p.files_count_total ?? (Array.isArray(p.files) ? p.files.length : undefined),
  };
}

export function mapTask(t, i = 0) {
  return {
    id: t.id ?? i,
    title: t.title ?? t.name ?? 'Untitled task',
    desc: t.description ?? '',
    priority: cap(t.priority ?? 'Medium'),
    progress: t.progress ?? undefined,
    reviewer: t.reviewer?.name,
    members: arr(t.assignees ?? t.members).map((m, j) => person(m, j + 1)),
    comments: t.comments_count ?? 0,
    due: t.due_date ?? '',
    status: t.status ?? 'todo',
    createdAt: t.created_at ?? null,
    completedAt: t.completed_at ?? null,
    updatedAt: t.updated_at ?? null,
    assigneeId: t.assigned_to ?? t.assignee?.id ?? null,
  };
}

// Kanban payload -> { key, title, tint, tasks[] } columns. Column tints match the board frame.
const COL_TINTS = { todo: '#F9FAFB', in_progress: '#E6EEFC', in_review: '#F7EBF4', completed: '#E9F4EA', done: '#E9F4EA' };
// Column or status names from the real API may be capitalised or spaced ("In Progress", "Pending", "To Do").
const colKey = (k) => {
  const x = String(k ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (['todo', 'to_do', 'pending', 'backlog', 'open', 'new'].includes(x)) return 'todo';
  if (['in_progress', 'inprogress', 'progress', 'doing', 'started'].includes(x)) return 'in_progress';
  if (['in_review', 'inreview', 'review', 'under_review'].includes(x)) return 'in_review';
  if (['completed', 'complete', 'done', 'finished', 'completed_tasks'].includes(x)) return 'completed';
  return x;
};
export function mapKanban(payload) {
  // Accepts the raw response envelope ({ success, data }), the data object, or a flat task list.
  let cols = payload?.data ?? payload?.columns ?? payload;
  if (cols && !Array.isArray(cols) && Array.isArray(cols.data) && !cols.todo) cols = cols.data;
  if (Array.isArray(cols)) {
    const g = {};
    cols.forEach((t) => { (g[colKey(t?.status)] ||= []).push(t); });
    cols = g;
  }
  const merged = {};
  Object.entries(cols || {}).forEach(([key, list]) => {
    const k = colKey(key);
    const items = Array.isArray(list) ? list : (Array.isArray(list?.tasks) ? list.tasks : arr(list?.data ?? list));
    (merged[k] ||= []).push(...items);
  });
  // Always show the four standard columns so counts read 0 rather than disappearing.
  ['todo', 'in_progress', 'in_review', 'completed'].forEach((k) => { merged[k] ||= []; });
  const order = ['todo', 'in_progress', 'in_review', 'completed'];
  return Object.entries(merged).sort((x, y) => (order.indexOf(x[0]) + 1 || 9) - (order.indexOf(y[0]) + 1 || 9)).map(([key, list]) => ({
    key,
    title: ({ todo: 'To-do', in_progress: 'In Progress', in_review: 'In Review', completed: 'Completed Tasks' })[key] ?? key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    tint: COL_TINTS[key] ?? '#EAF1FF',
    tasks: list.map(mapTask),
  }));
}

// "2026-11-26 10:00:00" or "10:00:00" -> "10:00"; anything else is shown as it came.
const hm = (v) => /(\d{1,2}):(\d{2})/.exec(String(v))?.slice(1, 3).join(':') ?? String(v);

// Meeting day: the resource's own meeting_date / date ("2026-11-27", parsed as plain Y-M-D so no timezone shift),
// else a full date-time in start_time. A bare time like "10:00:00" carries no day and is only used for the time label.
const ymd = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? '')); return m ? { year: +m[1], month: +m[2], day: +m[3] } : null; };
export function mapMeeting(m, i = 0) {
  const start = m.start_time ?? m.starts_at ?? '';
  let d = ymd(m.meeting_date) || ymd(m.date) || ymd(m.starts_at);
  if (!d && /\d{4}-\d{2}-\d{2}[T ]/.test(String(start))) {
    const dt = new Date(String(start));
    d = Number.isNaN(dt.getTime()) ? ymd(start) : { year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate() };
  }
  return {
    id: m.id ?? i,
    day: d ? d.day : null,
    month: d ? d.month : null,
    year: d ? d.year : null,
    title: m.title ?? m.subject ?? 'Meeting',
    span: m.start_time && m.end_time ? `${hm(m.start_time)} - ${hm(m.end_time)}` : (m.time ?? ''),
    members: arr(m.attendees ?? m.participants).map((a, j) => person(a, j + 1)),
    extra: Math.max(0, (m.attendees_count ?? m.participants_count ?? arr(m.attendees ?? m.participants).length) - 4),
  };
}

export function mapNotification(n, i = 0) {
  return {
    id: n.id ?? i,
    title: n.title ?? n.data?.title ?? 'Notification',
    body: n.message ?? n.body ?? n.data?.body ?? '',
    time: n.created_at ?? n.time ?? '',
    fresh: !(n.is_read ?? n.read_at ?? n.read),
  };
}

export function mapUser(u) {
  return {
    name: u?.name ?? '',
    email: u?.email ?? '',
    role: u?.job_title ?? u?.role ?? '',
    // No stock-photo fallback for the signed-in user: null means "no avatar on
    // the server", and pages render an initials placeholder instead.
    avatar: u?.avatar_url || u?.avatar || u?.photo_url || null,
    phone: u?.phone ?? '',
    about: u?.about ?? '',
    years: u?.years_of_experience ?? null,
    availableStatus: u?.available_status ?? '',
    currentProject: u?.current_project?.name ?? '',
    createdAt: u?.created_at ?? '',
  };
}

// /auth/me payload: { user, stats, recent_activities }.
export function mapMe(payload) {
  return {
    user: mapUser(payload?.user),
    stats: payload?.stats ?? null,
    activities: arr(payload?.recent_activities).map((a, i) => ({
      id: a.id ?? i,
      title: a.title ?? a.description ?? a.category ?? 'Activity',
      // Raw ISO timestamps are unreadable; format, but never invent a date.
      when: a.created_at ? formatDateTime(a.created_at) : '',
      at: a.created_at ?? null,
    })),
  };
}

// /dashboard payload: { overview, project_overview, active_projects{items},
// tasks{items}, teams{items}, upcoming_meetings{items}, recent_files{items} }.
const tryJson = (v) => {
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch { return null; }
};
export function mapDashboard(d) {
  const overview = tryJson(d?.overview) ?? {};
  // Real server (verified 2026-11-24): overview is nested
  // { tasks: { pending, in_progress, completed, completion_rate, ... }, projects: {...} }.
  // The docs said type:string (gap) and older fixtures were flat - keep both fallbacks.
  const t = overview.tasks ?? {};
  const items = (x) => arr(x?.items);
  return {
    kpis: [
      { label: 'Pending Tasks', value: t.pending ?? overview.pending_tasks ?? 0, delta: '', icon: 'pending' },
      { label: 'In Progress', value: t.in_progress ?? overview.in_progress_tasks ?? 0, delta: '', icon: 'progress' },
      { label: 'Completed', value: t.completed ?? overview.completed_tasks ?? 0, delta: '', icon: 'done' },
    ],
    completionRate: t.completion_rate ?? t.completed_percentage ?? overview.completion_rate ?? null,
    activeProjects: items(d?.active_projects).map((p, i) => ({
      id: p.id ?? i,
      name: p.name ?? `Project ${i + 1}`,
      color: ['#7D2D7E', '#04B5AE', '#005AFB'][i % 3], tint: ['#F2EAF2', '#E6F8F7', '#EAF1FF'][i % 3],
      done: p.tasks_completed ?? 0, total: p.tasks_total ?? 0,
    })),
    recentFiles: items(d?.recent_files).map((f, i) => ({
      id: f.id ?? null,
      name: f.name ?? `file ${i + 1}`,
      by: f.uploaded_by?.name ?? '',
      time: timeAgo(f.created_at),
      size: f.file_size_formatted ?? '',
    })),
    taskRows: items(d?.tasks).map((t) => ({
      title: t.name ?? 'Task',
      due: t.due_date ?? '',
      priority: cap(t.priority ?? 'Medium'),
      // API tasks carry status, never a progress percent: null renders
      // as unavailable - do not equate a guess with a genuine percent.
      progress: t.progress ?? null,
    })),
    teamMembers: items(d?.teams).map((t, i) => ({
      name: t.name ?? `Team ${i + 1}`,
      role: t.description ?? '',
      avatar: null,
      done: t.projects_count ?? 0, total: t.members_count ?? 0,
    })),
    upcoming: items(d?.upcoming_meetings).map((m, i) => ({
      title: m.title ?? 'Meeting',
      when: m.date ?? '',
      time: m.start_time && m.end_time ? `${m.start_time} - ${m.end_time}` : '',
      members: arr(m.participants).map((x, j) => person(x, j + 1)),
      extra: Math.max(0, arr(m.participants).length - 4),
    })),
  };
}

export function mapFileItem(f, i = 0) {
  return {
    id: f.id ?? i,
    fileId: f.id ?? null,
    name: f.name ?? f.file_name ?? 'file',
    size: f.file_size_formatted ?? f.size ?? f.human_size ?? '',
    by: (typeof f.uploaded_by === 'string' ? f.uploaded_by : f.uploaded_by?.name) ?? f.user?.name ?? f.uploader?.name ?? '',
    time: timeAgo(f.created_at),
  };
}

export function mapMessage(m, i = 0, myId = null) {
  const mine = m.is_own ?? m.mine ?? (myId != null && (m.sender?.id ?? m.user?.id) === myId);
  return {
    id: m.id ?? i,
    from: mine ? 'me' : 'them',
    text: m.body ?? m.text ?? m.message ?? '',
    time: m.created_at ? formatDateTime(m.created_at) : '',
    who: m.sender?.name ?? m.user?.name,
    attachment: m.attachment ? { id: m.attachment.id, name: m.attachment.name } : null,
  };
}

// /projects/{id}/teams items -> Teams tab columns.
export function mapTeam(t, i = 0) {
  return {
    name: t.name ?? `Team ${i + 1}`,
    members: arr(t.members).map((m, j) => ({
      name: m.name ?? m.user?.name ?? 'Member',
      role: m.job_title ?? m.role ?? m.user?.job_title ?? '',
      done: m.tasks_completed ?? m.completed_tasks ?? 0,
      total: m.tasks_total ?? m.total_tasks ?? 0,
      avatar: photo(m.user ?? m, j + 1),
    })),
  };
}

