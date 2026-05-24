import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const message = err.response?.data?.error || err.message || 'Request failed';
    err.userMessage = message;
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  profile: () => api.get('/auth/profile'),
};

export const jobsAPI = {
  list: (params) => api.get('/jobs', { params }),
  get: (id) => api.get(`/jobs/${id}`),
  create: (data) => api.post('/jobs', data),
  update: (id, data) => api.put(`/jobs/${id}`, data),
};

export const resumesAPI = {
  upload: (file, onProgress) => {
    const form = new FormData();
    form.append('resume', file);
    return api.post('/resumes/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onProgress,
    });
  },
  my: () => api.get('/resumes/my'),
  updateParsed: (resumeId, data) => api.patch(`/resumes/${resumeId}/parsed`, data),
  remove: (resumeId) => api.delete(`/resumes/${resumeId}`),
};

export const applicationsAPI = {
  apply: (data) => api.post('/applications', data),
  my: () => api.get('/applications/my'),
  byJob: (jobId) => api.get(`/applications/job/${jobId}`),
  updateStatus: (id, status) => api.patch(`/applications/${id}/status`, { status }),
  recalculate: (id) => api.post(`/applications/${id}/recalculate`),
};

export const searchAPI = {
  resumes: (q) => api.get('/search/resumes', { params: { q } }),
  jobs: (q) => api.get('/search/jobs', { params: { q } }),
  candidates: (params) => api.get('/search/candidates', { params }),
};

export const analyticsAPI = {
  dashboard: () => api.get('/analytics/dashboard'),
  rankings: (jobId) => api.get('/analytics/rankings', { params: jobId ? { jobId } : {} }),
};

export const candidatesAPI = {
  myProfile: () => api.get('/candidates/me/profile'),
  updateProfile: (data) => api.put('/candidates/profile', data),
};

export const notificationsAPI = {
  list: () => api.get('/notifications'),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
};

export default api;
