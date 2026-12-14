import { useCallback, useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import Select from '../components/ui/Select';
import Textarea from '../components/ui/Textarea';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { useAuth } from '../context/authStore';
import { useToast } from '../context/toastStore';
import { fetchCourses } from '../api/academics.api';
import {
  createAssignment,
  deleteAssignment,
  fetchAssignments,
  fetchSubmissions,
  gradeSubmission,
} from '../api/features.api';
import { formatDate, formatPercent } from '../lib/format';
import { ClipboardIcon, PlusIcon } from '../components/icons';

const emptyForm = {
  course: '',
  title: '',
  description: '',
  dueDate: '',
  maxMarks: 20,
};

const localDateTime = () => {
  const date = new Date(Date.now() + 7 * 86400000);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

/** Teaching view: set work, read submissions and record marks. */
export default function AssignmentsPage() {
  const { user } = useAuth();
  const { success, error: toastError } = useToast();

  const load = useCallback(() => fetchAssignments(), []);
  const { data, loading, error, reload } = useApi(load);

  const courses = useApi(useCallback(() => fetchCourses(), []));
  const courseList = useMemo(() => {
    const all = courses.data?.data || [];
    return user?.role === 'faculty'
      ? all.filter((course) => course.faculty === user.name)
      : all;
  }, [courses.data, user]);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [viewing, setViewing] = useState(null);
  const submissions = useApi(
    useCallback(
      () => (viewing ? fetchSubmissions(viewing.id) : Promise.resolve({ data: null })),
      [viewing]
    )
  );

  const [gradeTarget, setGradeTarget] = useState(null);
  const [gradeForm, setGradeForm] = useState({ marks: '', feedback: '' });
  const [grading, setGrading] = useState(false);

  const assignments = data?.data || [];

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');

    try {
      await createAssignment({
        ...form,
        dueDate: new Date(form.dueDate).toISOString(),
        maxMarks: Number(form.maxMarks),
      });
      success('Assignment created. Enrolled students were notified.');
      setOpen(false);
      setForm(emptyForm);
      reload();
    } catch (submitError) {
      setFormError(submitError.message);
      toastError(submitError.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (assignment) => {
    if (!window.confirm(`Delete "${assignment.title}" and all its submissions?`)) return;

    try {
      await deleteAssignment(assignment.id);
      success('Assignment removed');
      reload();
    } catch (removeError) {
      toastError(removeError.message);
    }
  };

  const openGrading = (row) => {
    setGradeTarget(row);
    setGradeForm({
      marks: row.submission?.marks ?? '',
      feedback: row.submission?.feedback || '',
    });
  };

  const saveGrade = async (event) => {
    event.preventDefault();
    setGrading(true);

    try {
      await gradeSubmission(viewing.id, gradeTarget.submission.id, {
        marks: Number(gradeForm.marks),
        feedback: gradeForm.feedback,
      });
      success(`Marks saved for ${gradeTarget.name}`);
      setGradeTarget(null);
      submissions.reload();
      reload();
    } catch (gradeError) {
      toastError(gradeError.message);
    } finally {
      setGrading(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Teaching · Assignments"
        title="Assignments"
        description="Set work with a deadline, follow submissions and record marks with feedback. Students are notified on creation."
        actions={
          <Button onClick={() => setOpen(true)} leftIcon={<PlusIcon size={16} />}>
            New assignment
          </Button>
        }
      />

      {loading && (
        <Card>
          <LoadingState rows={5} />
        </Card>
      )}

      {error && (
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      )}

      {!loading && !error && assignments.length === 0 && (
        <Card>
          <EmptyState
            icon={<ClipboardIcon />}
            title="No assignments yet"
            description="Create the first assignment for one of your courses. Students see it immediately."
            action={<Button onClick={() => setOpen(true)}>New assignment</Button>}
          />
        </Card>
      )}

      {assignments.length > 0 && (
        <Card>
          <CardHeader
            action={
              <Badge variant="navy" size="sm">
                {assignments.length} total
              </Badge>
            }
          >
            <CardTitle>All assignments</CardTitle>
            <CardDescription>Ordered by deadline, earliest first</CardDescription>
          </CardHeader>

          <Table>
            <THead>
              <Tr>
                <Th>Assignment</Th>
                <Th>Course</Th>
                <Th>Deadline</Th>
                <Th align="right">Marks</Th>
                <Th align="center">Submitted</Th>
                <Th align="center">Graded</Th>
                <Th align="right">Actions</Th>
              </Tr>
            </THead>
            <TBody>
              {assignments.map((assignment) => (
                <Tr key={assignment.id}>
                  <Td className="max-w-[280px] whitespace-normal">
                    <p className="font-medium text-navy-900">{assignment.title}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {assignment.createdByName || 'Academic office'}
                    </p>
                  </Td>
                  <Td className="text-muted">{assignment.course?.code}</Td>
                  <Td>
                    <p className="text-sm text-navy-800">{formatDate(assignment.dueDate)}</p>
                    {assignment.overdue ? (
                      <Badge variant="danger" size="sm">
                        Closed
                      </Badge>
                    ) : (
                      <Badge variant="brand" size="sm">
                        Open
                      </Badge>
                    )}
                  </Td>
                  <Td align="right" className="tabular text-muted">
                    {assignment.maxMarks}
                  </Td>
                  <Td align="center" className="tabular">
                    {assignment.submissionCount}
                  </Td>
                  <Td align="center" className="tabular">
                    {formatPercent(
                      (assignment.gradedCount / Math.max(1, assignment.submissionCount)) * 100
                    )}
                  </Td>
                  <Td align="right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setViewing(assignment)}
                      >
                        Submissions
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(assignment)}>
                        Delete
                      </Button>
                    </div>
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </Card>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New assignment"
        description="Students enrolled in the course get a notification."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button form="assignment-form" type="submit" loading={saving}>
              Create
            </Button>
          </>
        }
      >
        <form id="assignment-form" onSubmit={submit} className="space-y-4">
          {formError && (
            <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">{formError}</p>
          )}

          <Select
            label="Course"
            value={form.course}
            onChange={(event) => setForm({ ...form, course: event.target.value })}
            options={courseList.map((course) => ({
              value: course.id,
              label: `${course.code} · ${course.title}`,
            }))}
            placeholder="Choose a course"
            required
          />

          <Input
            label="Title"
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            placeholder="Normalisation exercise"
            required
          />

          <Textarea
            label="Description"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            rows={3}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Deadline"
              type="datetime-local"
              value={form.dueDate || localDateTime()}
              onChange={(event) => setForm({ ...form, dueDate: event.target.value })}
              required
            />
            <Input
              label="Maximum marks"
              type="number"
              min="1"
              max="100"
              value={form.maxMarks}
              onChange={(event) => setForm({ ...form, maxMarks: event.target.value })}
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        size="xl"
        title={viewing ? viewing.title : ''}
        description={
          viewing
            ? `${viewing.course?.code} · due ${formatDate(viewing.dueDate)} · out of ${viewing.maxMarks}`
            : ''
        }
      >
        {submissions.loading && <LoadingState rows={5} />}
        {submissions.error && (
          <ErrorState message={submissions.error} onRetry={submissions.reload} />
        )}

        {submissions.data?.data && (
          <Table>
            <THead>
              <Tr>
                <Th>Student</Th>
                <Th>Submitted</Th>
                <Th align="center">Status</Th>
                <Th align="right">Marks</Th>
                <Th align="right">Action</Th>
              </Tr>
            </THead>
            <TBody>
              {submissions.data.data.rows.map((row) => (
                <Tr key={row.studentId}>
                  <Td>
                    <p className="font-medium text-navy-900">{row.name}</p>
                    <p className="text-xs text-muted">{row.rollNumber}</p>
                  </Td>
                  <Td className="text-muted">
                    {row.submission ? formatDate(row.submission.submittedAt) : '—'}
                  </Td>
                  <Td align="center">
                    {row.submission ? (
                      <Badge
                        variant={
                          row.submission.status === 'graded'
                            ? 'success'
                            : row.submission.late
                              ? 'warning'
                              : 'brand'
                        }
                        size="sm"
                        dot
                      >
                        {row.submission.status === 'graded'
                          ? 'Graded'
                          : row.submission.late
                            ? 'Late'
                            : 'Submitted'}
                      </Badge>
                    ) : (
                      <Badge variant="neutral" size="sm">
                        Not submitted
                      </Badge>
                    )}
                  </Td>
                  <Td align="right" className="tabular">
                    {row.submission?.marks ?? '—'}
                  </Td>
                  <Td align="right">
                    {row.submission && (
                      <Button size="sm" variant="outline" onClick={() => openGrading(row)}>
                        {row.submission.status === 'graded' ? 'Update' : 'Grade'}
                      </Button>
                    )}
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        )}
      </Modal>

      <Modal
        open={Boolean(gradeTarget)}
        onClose={() => setGradeTarget(null)}
        title={gradeTarget ? `Grade · ${gradeTarget.name}` : ''}
        description={
          viewing
            ? `Out of ${viewing.maxMarks}. The student sees the mark and the feedback.`
            : ''
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setGradeTarget(null)}>
              Cancel
            </Button>
            <Button form="grade-form" type="submit" loading={grading}>
              Save marks
            </Button>
          </>
        }
      >
        <form id="grade-form" onSubmit={saveGrade} className="space-y-4">
          {gradeTarget?.submission?.content && (
            <div className="rounded-md border border-line bg-canvas/60 px-3 py-2 text-sm text-navy-800">
              <p className="eyebrow">Submission</p>
              <p className="mt-1 whitespace-pre-wrap">{gradeTarget.submission.content}</p>
              {gradeTarget.submission.link && (
                <a
                  href={gradeTarget.submission.link}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block text-xs font-medium text-brand-700 underline"
                >
                  Open submitted link
                </a>
              )}
            </div>
          )}

          <Input
            label="Marks"
            type="number"
            min="0"
            max={viewing?.maxMarks || 100}
            value={gradeForm.marks}
            onChange={(event) => setGradeForm({ ...gradeForm, marks: event.target.value })}
            required
          />

          <Textarea
            label="Feedback"
            value={gradeForm.feedback}
            onChange={(event) => setGradeForm({ ...gradeForm, feedback: event.target.value })}
            rows={3}
          />
        </form>
      </Modal>
    </div>
  );
}
