import { Router } from 'express';
import { facultySummary, studentSummary } from '../controllers/portal.controller.js';
import { facultyTimetable, myTimetable } from '../controllers/timetable.controller.js';
import {
  cancelLeaveApplication,
  createLeaveApplication,
  downloadLeaveDocument,
  myLeaveApplications,
} from '../controllers/leave.controller.js';
import {
  myAcademicHistory,
  myAcademicHistoryPdf,
} from '../controllers/academicHistory.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/summary', authenticate, authorize('student'), studentSummary);
router.get('/timetable', authenticate, authorize('student'), myTimetable);
router.get('/faculty-summary', authenticate, authorize('faculty'), facultySummary);
// Faculty timetable: same published timetable records, only this faculty member's classes.
router.get('/faculty-timetable', authenticate, authorize('faculty'), facultyTimetable);

// Student services: leave applications. Student id comes from the token only.
router.get('/leave', authenticate, authorize('student'), myLeaveApplications);
router.post('/leave', authenticate, authorize('student'), createLeaveApplication);
router.patch('/leave/:id/cancel', authenticate, authorize('student'), cancelLeaveApplication);
router.get('/leave/:id/document', authenticate, authorize('student'), downloadLeaveDocument);

// Academic history: the student's own semester sheets.
router.get('/academic-history', authenticate, authorize('student'), myAcademicHistory);
router.get('/academic-history/pdf', authenticate, authorize('student'), myAcademicHistoryPdf);

export default router;
