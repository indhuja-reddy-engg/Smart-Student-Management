import api from './client';

const unwrap = (response) => response.data;

export const fetchDashboard = () => api.get('/dashboard').then(unwrap);

export const fetchStudents = (params) =>
  api.get('/students', { params }).then(unwrap);

export const fetchStudent = (id) => api.get(`/students/${id}`).then(unwrap);

export const createStudent = (payload) =>
  api.post('/students', payload).then(unwrap);

export const updateStudent = (id, payload) =>
  api.patch(`/students/${id}`, payload).then(unwrap);

export const deactivateStudent = (id) =>
  api.patch(`/students/${id}/deactivate`).then(unwrap);

export const fetchCourses = () => api.get('/courses').then(unwrap);

export const fetchAttendanceCourses = () =>
  api.get('/attendance/courses').then(unwrap);

export const fetchRoster = (params) =>
  api.get('/attendance/roster', { params }).then(unwrap);

export const markAttendance = (payload) =>
  api.post('/attendance', payload).then(unwrap);

export const fetchPerformance = () => api.get('/performance').then(unwrap);

export const fetchActivity = (params) =>
  api.get('/activity', { params }).then(unwrap);

export const fetchStatus = () => api.get('/status').then(unwrap);
