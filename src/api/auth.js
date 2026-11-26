// Auth + profile endpoints (Authentication, Profile).
import { request, setToken } from './client';

export async function login(email, password) {
  const res = await request('/auth/login', { method: 'POST', auth: false, body: { email, password } });
  if (res?.data?.token) setToken(res.data.token);
  return res;
}
export const register = (payload) => request('/auth/register', { method: 'POST', auth: false, body: payload });
export const forgotPassword = (email) => request('/auth/forgot-password', { method: 'POST', auth: false, body: { email } });
export const verifyResetOtp = (payload) => request('/auth/verify-reset-otp', { method: 'POST', auth: false, body: payload });
export const resetPassword = (payload) => request('/auth/reset-password', { method: 'POST', auth: false, body: payload });
export async function logout() {
  try { await request('/auth/logout', { method: 'POST' }); } finally { setToken(null); }
}
export const me = () => request('/auth/me');
export const updateProfile = (payload, method = 'PUT') => request('/auth/profile', { method, body: payload });
export const deleteAvatar = () => request('/auth/profile/avatar', { method: 'DELETE' });
export const socialRedirectUrl = (provider) => `https://collabspace.huma-volve.com/api/v1/auth/social/${provider}/redirect`;
export const changePassword = (payload) => request('/auth/password', { method: 'PUT', body: payload });
// Follow Laravel pagination ({data:{data:[...],meta|last_page}}) and return {data: allRows}.
async function allPages(path) {
  const rows = [];
  for (let page = 1; page <= 20; page++) {
    const res = await request(`${path}?page=${page}&per_page=50`);
    const d = res?.data;
    const list = Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
    rows.push(...list);
    const last = d?.meta?.last_page ?? d?.last_page ?? 1;
    if (!list.length || page >= last) break;
  }
  return { data: rows };
}
export const myTasks = () => allPages('/auth/profile/tasks');
export const myFiles = () => allPages('/auth/profile/files');
