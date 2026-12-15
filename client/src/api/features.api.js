import api from './client';

const unwrap = (response) => response.data;

/* Authentication */
export const loginRequest = (payload) => api.post('/auth/login', payload).then(unwrap);
export const fetchMe = () => api.get('/auth/me').then(unwrap);
export const saveStudyPreferences = (payload) =>
  api.patch('/auth/me/study-preferences', payload).then(unwrap);

/* Student and faculty home pages */
export const fetchStudentSummary = () => api.get('/me/summary').then(unwrap);
export const fetchMyTimetable = () => api.get('/me/timetable').then(unwrap);
export const fetchFacultySummary = () => api.get('/me/faculty-summary').then(unwrap);
export const fetchFacultyTimetable = () => api.get('/me/faculty-timetable').then(unwrap);

/* Faculty management */
export const fetchFaculty = () => api.get('/faculty').then(unwrap);
export const createFaculty = (payload) => api.post('/faculty', payload).then(unwrap);

/* Academic risk */
export const fetchRiskCentre = (params) => api.get('/risk', { params }).then(unwrap);
export const fetchRiskStudent = (id) => api.get(`/risk/${id}`).then(unwrap);
export const addIntervention = (id, payload) =>
  api.post(`/risk/${id}/interventions`, payload).then(unwrap);
export const toggleIntervention = (id) =>
  api.patch(`/risk/interventions/${id}`).then(unwrap);

/* Assignments */
export const fetchAssignments = () => api.get('/assignments').then(unwrap);
export const createAssignment = (payload) => api.post('/assignments', payload).then(unwrap);
export const updateAssignment = (id, payload) =>
  api.patch(`/assignments/${id}`, payload).then(unwrap);
export const deleteAssignment = (id) => api.delete(`/assignments/${id}`).then(unwrap);
export const fetchSubmissions = (id) => api.get(`/assignments/${id}/submissions`).then(unwrap);
export const submitAssignment = (id, payload) =>
  api.post(`/assignments/${id}/submit`, payload).then(unwrap);
export const gradeSubmission = (assignmentId, submissionId, payload) =>
  api.patch(`/assignments/${assignmentId}/submissions/${submissionId}`, payload).then(unwrap);

/* Attendance helpers */
export const fetchShortage = (studentId) =>
  api.get('/attendance/shortage', { params: { studentId } }).then(unwrap);
export const fetchMonthlyAttendance = (studentId) =>
  api.get('/attendance/monthly', { params: { studentId } }).then(unwrap);

/* Study planner */
export const fetchPlan = () => api.get('/planner').then(unwrap);
export const generatePlan = () => api.post('/planner/generate').then(unwrap);
export const approvePlan = (approved = true) =>
  api.patch('/planner/approve', { approved }).then(unwrap);
export const updatePlanSession = (id, payload) =>
  api.patch(`/planner/sessions/${id}`, payload).then(unwrap);
export const deletePlanSession = (id) =>
  api.delete(`/planner/sessions/${id}`).then(unwrap);

/* AI assistant */
export const askAssistant = (message) => api.post('/ai/chat', { message }).then(unwrap);

/* Leave applications */
export const fetchMyLeaveApplications = () => api.get('/me/leave').then(unwrap);
export const submitLeaveApplication = (payload) => api.post('/me/leave', payload).then(unwrap);
export const cancelLeaveApplication = (id) =>
  api.patch(`/me/leave/${id}/cancel`).then(unwrap);

/* Academic history */
export const fetchMyAcademicHistory = () => api.get('/me/academic-history').then(unwrap);

/* Notifications */
export const fetchNotifications = () => api.get('/notifications').then(unwrap);
export const markNotificationRead = (id) =>
  api.patch(`/notifications/${id}/read`).then(unwrap);
export const markAllNotificationsRead = () => api.patch('/notifications/read-all').then(unwrap);

/* Google Calendar */
export const fetchCalendarStatus = () => api.get('/calendar').then(unwrap);
export const fetchCalendarAuthUrl = () => api.get('/calendar/auth-url').then(unwrap);
export const syncCalendar = () => api.post('/calendar/sync').then(unwrap);
export const disconnectCalendar = () => api.delete('/calendar').then(unwrap);

/** Downloads any file through the authenticated Axios instance. */
async function downloadFile(url, filename) {
  const response = await api.get(url, { responseType: 'blob' });
  const objectUrl = URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

export const downloadAcademicHistoryPdf = () =>
  downloadFile('/me/academic-history/pdf', 'academic-history.pdf');

export const downloadLeaveDocument = (id, filename) =>
  downloadFile(`/me/leave/${id}/document`, filename || 'leave-document');

/** Downloads a CSV report through the authenticated Axios instance. */
export async function downloadReport(type) {
  const response = await api.get(`/reports/${type}.csv`, { responseType: 'blob' });
  const url = URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${type}-report.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
/* Mentorship */
export const fetchMyMentees = () =>
  api.get('/mentorship/mentees').then(unwrap);

export const fetchMyMentor = () =>
  api.get('/mentorship/my-mentor').then(unwrap);

export const addMenteeNote = (studentId, payload) =>
  api.post(`/mentorship/mentees/${studentId}/notes`, payload).then(unwrap);

export const resolveMenteeNote = (noteId) =>
  api.patch(`/mentorship/notes/${noteId}/resolve`).then(unwrap);

export const createMeetingRequest = (payload) =>
  api.post('/mentorship/requests', payload).then(unwrap);

export const fetchMyMeetingRequests = () =>
  api.get('/mentorship/requests/mine').then(unwrap);

export const fetchMeetingRequests = () =>
  api.get('/mentorship/requests').then(unwrap);

export const updateMeetingRequest = (requestId, payload) =>
  api.patch(`/mentorship/requests/${requestId}`, payload).then(unwrap);

export const assignStudentMentor = (studentId, mentorId) =>
  api.patch(`/students/${studentId}/mentor`, { mentorId }).then(unwrap);
