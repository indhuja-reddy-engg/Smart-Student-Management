import api from './client';

const unwrap = (response) => response.data;

/* Syllabus management (admin) */
export const fetchSyllabi = () => api.get('/syllabus').then(unwrap);
export const fetchSyllabus = (id) => api.get(`/syllabus/${id}`).then(unwrap);
export const createSyllabus = (payload) => api.post('/syllabus', payload).then(unwrap);
export const updateSyllabus = (id, payload) => api.patch(`/syllabus/${id}`, payload).then(unwrap);
export const deleteSyllabus = (id) => api.delete(`/syllabus/${id}`).then(unwrap);
export const fetchSyllabusOverview = () => api.get('/syllabus/overview').then(unwrap);

/* Teaching progress (faculty) */
export const fetchMySyllabusSummary = () => api.get('/syllabus/mine/summary').then(unwrap);
export const completeSyllabusTopic = (syllabusId, topicId, payload) =>
  api.patch(`/syllabus/${syllabusId}/topics/${topicId}/progress`, payload).then(unwrap);
