import { request, toQueryString } from './http.js';

export const authApi = {
  register: (body) => request('/auth/register', { method: 'POST', body, auth: false }),
  login: (body) => request('/auth/login', { method: 'POST', body, auth: false }),
  me: () => request('/auth/me'),
};

export const applicationsApi = {
  list: (params) => request(`/applications${toQueryString(params)}`),
  stats: () => request('/applications/stats'),
  create: (body) => request('/applications', { method: 'POST', body }),
  update: (id, body) => request(`/applications/${id}`, { method: 'PATCH', body }),
  remove: (id) => request(`/applications/${id}`, { method: 'DELETE' }),
};
