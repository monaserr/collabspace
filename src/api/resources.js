// Resource endpoints, one small module area per API area.
import { request, apiBase, getToken } from './client';

// Teams
export const listTeamRoles = () => request('/team-roles');
export const listTeams = (page = 1) => request(`/teams?page=${page}&per_page=15`);
export const getTeam = (id) => request(`/teams/${id}`);
export const createTeam = (payload) => request('/teams', { method: 'POST', body: payload });

// Projects
export const listProjects = (params = {}) => {
  const q = new URLSearchParams({ page: 1, per_page: 15, sort: 'newest', ...params });
  return request(`/projects?${q}`);
};
// All pages of the project list (Laravel paginator: data.meta.last_page), newest first.
export async function listAllProjects() {
  const out = [];
  for (let page = 1; page <= 20; page++) {
    const res = await listProjects({ page, per_page: 50 });
    const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res?.data?.data) ? res.data.data : [];
    out.push(...rows);
    const last = res?.data?.meta?.last_page ?? res?.meta?.last_page ?? 1;
    if (!rows.length || page >= last) break;
  }
  return out;
}
export const getProjectOverview = (id) => request(`/projects/${id}/overview`);
export const getProjectTeams = (id) => request(`/projects/${id}/teams`);
export const createProject = (payload) => request('/projects', { method: 'POST', body: payload });
export const updateProject = (id, payload) => request(`/projects/${id}`, { method: 'PUT', body: payload });

// Tasks & kanban
export const listTasks = (params = {}) => request(`/tasks?${new URLSearchParams(params)}`);
export const getKanban = (projectId) => request(`/projects/${projectId}/tasks/kanban`);
export const createTask = (payload) => request('/tasks', { method: 'POST', body: payload });
export const updateTask = (id, payload) => request(`/tasks/${id}`, { method: 'PUT', body: payload });
export const setTaskStatus = (id, status) => request(`/tasks/${id}/status`, { method: 'PATCH', body: { status } });

// Meetings & AI summaries
export const listMeetings = (params = {}) => request(`/meetings?${new URLSearchParams(params)}`);
// All pages of meetings (Laravel paginator), so a meeting on a later page still reaches the calendar.
export async function listAllMeetings() {
  const out = [];
  for (let page = 1; page <= 20; page++) {
    const res = await listMeetings({ page, per_page: 50 });
    const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res?.data?.data) ? res.data.data : [];
    out.push(...rows);
    const last = res?.data?.meta?.last_page ?? res?.meta?.last_page ?? 1;
    if (!rows.length || page >= last) break;
  }
  return out;
}
export const getMeeting = (id) => request(`/meetings/${id}`);
export const createMeeting = (payload) => request('/meetings', { method: 'POST', body: payload });
export const getMeetingSummary = (id) => request(`/meetings/${id}/summary`);
export const generateMeetingSummary = (id, transcript) => request(`/meetings/${id}/summary/generate`, { method: 'POST', body: { transcript: transcript || null } });
export const updateMeetingSummary = (id, payload) => request(`/meetings/${id}/summary`, { method: 'PUT', body: payload });
export const createTasksFromSummary = (id, payload = {}) => request(`/meetings/${id}/summary/create-tasks`, { method: 'POST', body: payload });
export const listMeetingNotes = (id) => request(`/meetings/${id}/notes`);
export const addMeetingNote = (id, content) => request(`/meetings/${id}/notes`, { method: 'POST', body: { content } });
export const updateMeetingNote = (id, noteId, content) => request(`/meetings/${id}/notes/${noteId}`, { method: 'PUT', body: { content } });
export const deleteMeetingNote = (id, noteId) => request(`/meetings/${id}/notes/${noteId}`, { method: 'DELETE' });
export const listMeetingComments = (id) => request(`/meetings/${id}/comments`);
export const addMeetingComment = (id, body, parentId = null) => request(`/meetings/${id}/comments`, { method: 'POST', body: { body, parent_id: parentId } });
export const updateMeetingComment = (id, commentId, body) => request(`/meetings/${id}/comments/${commentId}`, { method: 'PUT', body: { body } });
export const deleteMeetingComment = (id, commentId) => request(`/meetings/${id}/comments/${commentId}`, { method: 'DELETE' });

// Files
export const listFiles = (params = {}) => request(`/files?${new URLSearchParams(params)}`);
export const uploadFile = (formData) => request('/files', { method: 'POST', formData });

// Project chat
export const listMessages = (projectId) => request(`/projects/${projectId}/messages?per_page=20`);
export const sendMessage = (projectId, body) => request(`/projects/${projectId}/messages`, { method: 'POST', body });
export const unreadCount = (projectId) => request(`/projects/${projectId}/messages/unread-count`);

// Notifications
export const listNotifications = (unreadOnly = false) =>
  request(`/notifications?per_page=15${unreadOnly ? '&status=unread' : ''}`);
export const markAllRead = () => request('/notifications/mark-all-read', { method: 'POST' });

// Dashboard & AI assistant
export const getDashboard = () => request('/dashboard');
// Global search (GET /search?q=...). Response data.results is loosely typed in
// the contract (string), so callers parse defensively.
export const searchAll = (q, limit = 10) => request(`/search?${new URLSearchParams({ q, limit })}`);
// Contract: POST /ai/ask takes {query} (2..1000 chars) + optional project_id.
export const askAi = (query, projectId) =>
  request('/ai/ask', { method: 'POST', body: projectId ? { query, project_id: projectId } : { query } });

// Reports
export const projectReports = () => request('/reports/projects');
export const taskReports = () => request('/reports/tasks');
export const teamReports = () => request('/reports/teams');

// GET /files/{id}/download needs the bearer token, so a plain link will not
// work: fetch the bytes, then hand the browser a temporary object URL.
export async function downloadFile(id, name = 'file') {
  const res = await fetch(`${apiBase()}/files/${id}/download`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) {
    const j = await res.json().catch(() => null);
    throw new Error(j?.message || `Download failed (${res.status})`);
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export const listUsers = () => request('/users?per_page=100');
export const assignTask = (id, payload) => request(`/tasks/${id}/assign`, { method: 'PATCH', body: payload });

// Upload picked files for a new project or task. Returns the names that failed.
export async function uploadAll(files = [], ids = {}) {
  const failed = [];
  for (const f of files) {
    const fd = new FormData();
    fd.append('file', f);
    Object.entries(ids).forEach(([k, v]) => { if (v != null) fd.append(k, String(v)); });
    try { await uploadFile(fd); } catch (e) { failed.push(`${f.name} (${e.message})`); }
  }
  return failed;
}
