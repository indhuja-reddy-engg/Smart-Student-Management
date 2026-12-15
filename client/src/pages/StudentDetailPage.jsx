import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import ProgressBar from '../components/ui/ProgressBar';
import StatCard from '../components/ui/StatCard';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import Button from '../components/ui/Button';
import Textarea from '../components/ui/Textarea';
import useApi from '../hooks/useApi';
import { useAuth } from '../context/authStore';
import { useToast } from '../context/toastStore';

import {
  fetchStudent,
  updateStudent,
  deactivateStudent,
} from '../api/academics.api';

import {
  addIntervention,
  fetchRiskStudent,
  fetchFaculty,
  assignStudentMentor,
} from '../api/features.api';

import { formatDate, formatPercent } from '../lib/format';

import {
  attendanceTone,
  riskLabel,
  riskVariant,
  scoreTone,
} from '../lib/risk';

import {
  AttendanceIcon,
  ChevronLeftIcon,
  MailIcon,
  TrendIcon,
  UserIcon,
} from '../components/icons';

const statusVariant = {
  present: 'success',
  late: 'warning',
  absent: 'danger',
};

export default function StudentDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { success, error: toastError } = useToast();

  const isStaff = user?.role === 'admin' || user?.role === 'faculty';
  const isAdmin = user?.role === 'admin';

  const load = useCallback(() => fetchStudent(id), [id]);
  const { data, loading, error, reload } = useApi(load);
  const student = data?.data;

  const riskLoad = useCallback(
    () => (isStaff ? fetchRiskStudent(id) : Promise.resolve({ data: null })),
    [id, isStaff]
  );

  const risk = useApi(riskLoad).data?.data;

  const [editing, setEditing] = useState(false);
  const [savingStudent, setSavingStudent] = useState(false);

  const [form, setForm] = useState({
    name: '',
    rollNumber: '',
    email: '',
    phone: '',
    program: '',
    department: '',
    semester: '',
    section: '',
    batch: '',
    advisor: '',
  });

  const [note, setNote] = useState({
    area: 'Attendance',
    note: '',
    recommendation: '',
  });

  const [savingNote, setSavingNote] = useState(false);

  // Mentor assignment state
  const [facultyList, setFacultyList] = useState([]);
  const [selectedMentor, setSelectedMentor] = useState('');
  const [loadingFaculty, setLoadingFaculty] = useState(false);
  const [savingMentor, setSavingMentor] = useState(false);

  // Load faculty members for Admin mentor assignment.
  const loadFaculty = useCallback(async () => {
    if (!isAdmin) return;

    try {
      setLoadingFaculty(true);

      const result = await fetchFaculty();

      setFacultyList(
        (result.data || []).filter(
          (faculty) => faculty.status !== 'inactive'
        )
      );
    } catch (err) {
      toastError(err.message);
    } finally {
      setLoadingFaculty(false);
    }
  }, [isAdmin, toastError]);

  useEffect(() => {
    loadFaculty();
  }, [loadFaculty]);

  // Keep selected mentor synchronized with the loaded student.
  useEffect(() => {
    setSelectedMentor(student?.mentor?._id || '');
  }, [student?._id, student?.mentor?._id]);

  // Populate the edit form with current student details.
  const startEditing = () => {
    setForm({
      name: student.name || '',
      rollNumber: student.rollNumber || '',
      email: student.email || '',
      phone: student.phone || '',
      program: student.program || '',
      department: student.department || '',
      semester: student.semester ?? '',
      section: student.section || '',
      batch: student.batch || '',
      advisor: student.advisor || '',
    });

    setEditing(true);
  };

  // Save updated student details.
  const saveStudent = async (event) => {
    event.preventDefault();
    setSavingStudent(true);

    try {
      await updateStudent(id, form);
      success('Student details updated successfully');
      setEditing(false);
      reload();
    } catch (saveError) {
      toastError(saveError.message);
    } finally {
      setSavingStudent(false);
    }
  };

  // Assign, change or remove a faculty mentor.
  const saveMentor = async (event) => {
    event.preventDefault();
    setSavingMentor(true);

    try {
      await assignStudentMentor(id, selectedMentor || null);

      success(
        selectedMentor
          ? 'Faculty mentor assigned successfully'
          : 'Faculty mentor removed successfully'
      );

      reload();
    } catch (saveError) {
      toastError(saveError.message);
    } finally {
      setSavingMentor(false);
    }
  };

  // Deactivate a student without deleting academic history.
  const handleDeactivate = async () => {
    if (
      !window.confirm(
        `Deactivate ${student.name}? Their academic history will be preserved.`
      )
    ) {
      return;
    }

    try {
      await deactivateStudent(id);
      success('Student deactivated successfully');
      reload();
    } catch (deactivateError) {
      toastError(deactivateError.message);
    }
  };

  // Save faculty intervention notes.
  const saveNote = async (event) => {
    event.preventDefault();
    setSavingNote(true);

    try {
      await addIntervention(id, {
        ...note,
        riskBand: risk?.band || 'medium',
      });

      success('Intervention note saved');

      setNote({
        area: 'Attendance',
        note: '',
        recommendation: '',
      });

      reload();
    } catch (saveError) {
      toastError(saveError.message);
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link
        to="/students"
        className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-brand-700"
      >
        <ChevronLeftIcon size={14} />
        Back to student register
      </Link>

      {loading && (
        <Card>
          <LoadingState rows={6} />
        </Card>
      )}

      {error && (
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      )}

      {student && (
        <>
          <PageHeader
            eyebrow={`${student.program} · Semester ${student.semester} · Section ${student.section}`}
            title={student.name}
            description={`${student.rollNumber} · ${student.email}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={riskVariant(student.risk)} dot>
                  {riskLabel(student.risk)}
                </Badge>

                {isAdmin && (
                  <>
                    <Button size="sm" onClick={startEditing}>
                      Edit student
                    </Button>

                    <Button size="sm" onClick={handleDeactivate}>
                      Deactivate
                    </Button>
                  </>
                )}
              </div>
            }
          />

          {editing && isAdmin && (
            <Card>
              <CardHeader>
                <CardTitle>Edit student details</CardTitle>
                <CardDescription>
                  Update the student's personal and academic information.
                </CardDescription>
              </CardHeader>

              <form
                onSubmit={saveStudent}
                className="grid gap-4 px-5 pb-5 sm:grid-cols-2"
              >
                {[
                  ['name', 'Full name'],
                  ['rollNumber', 'Roll number'],
                  ['email', 'Email'],
                  ['phone', 'Phone'],
                  ['program', 'Program'],
                  ['department', 'Department'],
                  ['semester', 'Semester'],
                  ['section', 'Section'],
                  ['batch', 'Batch'],
                  ['advisor', 'Advisor'],
                ].map(([field, label]) => (
                  <label
                    key={field}
                    className="space-y-1 text-sm font-medium text-navy-800"
                  >
                    {label}

                    <input
                      className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand-600"
                      type={
                        field === 'email'
                          ? 'email'
                          : field === 'semester'
                            ? 'number'
                            : 'text'
                      }
                      min={field === 'semester' ? 1 : undefined}
                      max={field === 'semester' ? 8 : undefined}
                      value={form[field]}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          [field]: event.target.value,
                        })
                      }
                      required={[
                        'name',
                        'rollNumber',
                        'email',
                        'semester',
                      ].includes(field)}
                    />
                  </label>
                ))}

                <div className="flex gap-2 sm:col-span-2">
                  <Button type="submit" loading={savingStudent}>
                    Save changes
                  </Button>

                  <Button
                    type="button"
                    onClick={() => setEditing(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {/* ADMIN MENTOR ASSIGNMENT */}
          {isAdmin && (
            <Card>
              <CardHeader>
                <CardTitle>Faculty Mentor Assignment</CardTitle>
                <CardDescription>
                  Assign or change the faculty mentor responsible for this student.
                </CardDescription>
              </CardHeader>

              <form
                onSubmit={saveMentor}
                className="space-y-4 px-5 pb-5"
              >
                <div>
                  <p className="mb-2 text-sm font-medium text-navy-800">
                    Current mentor
                  </p>

                  <p className="text-sm text-muted">
                    {student.mentor?.name || 'No mentor assigned yet'}
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-navy-800">
                    Select faculty mentor
                  </label>

                  <select
                    value={selectedMentor}
                    onChange={(event) =>
                      setSelectedMentor(event.target.value)
                    }
                    disabled={loadingFaculty}
                    className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand-600 disabled:opacity-50"
                  >
                    <option value="">No mentor assigned</option>

                    {facultyList.map((faculty) => (
                      <option key={faculty._id} value={faculty._id}>
                        {faculty.name} — {faculty.designation || 'Faculty'}
                      </option>
                    ))}
                  </select>

                  {!loadingFaculty && facultyList.length === 0 && (
                    <p className="mt-2 text-xs text-amber-700">
                      No faculty members were returned. Check the faculty API.
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  size="sm"
                  loading={savingMentor}
                  disabled={loadingFaculty}
                >
                  Save mentor assignment
                </Button>
              </form>
            </Card>
          )}

          {/* STUDENT SUMMARY */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Attendance"
              value={formatPercent(student.attendancePct)}
              hint="across all courses"
              icon={<AttendanceIcon size={16} />}
              tone={student.attendancePct < 75 ? 'danger' : 'brand'}
            />

            <StatCard
              label="Average score"
              value={formatPercent(student.averageScore)}
              hint="all assessments"
              icon={<TrendIcon size={16} />}
              tone={student.averageScore < 50 ? 'danger' : 'success'}
            />

            <StatCard
              label="Courses"
              value={student.courses.length}
              hint={`${student.courses.reduce(
                (sum, course) => sum + course.credits,
                0
              )} credits this term`}
              icon={<UserIcon size={16} />}
              tone="navy"
            />

            <Card className="p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="eyebrow">Academic advisor</p>

                <span className="grid h-8 w-8 place-items-center rounded-md bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-700/15">
                  <MailIcon size={16} />
                </span>
              </div>

              <p className="mt-4 font-display text-lg font-semibold leading-tight text-navy-900">
                {student.advisor || 'Not assigned'}
              </p>

              <p className="mt-2 border-t border-line pt-2 text-[11px] text-muted">
                Joined {formatDate(student.joinedOn)} · Batch {student.batch}
              </p>
            </Card>
          </div>

          {/* COURSE PERFORMANCE */}
          <Card>
            <CardHeader>
              <CardTitle>Course performance</CardTitle>
              <CardDescription>
                Attendance and assessment score for each enrolled course
              </CardDescription>
            </CardHeader>

            <Table>
              <THead>
                <Tr>
                  <Th>Course</Th>
                  <Th>Faculty</Th>
                  <Th align="center">Credits</Th>
                  <Th>Attendance</Th>
                  <Th>Score</Th>
                </Tr>
              </THead>

              <TBody>
                {student.courses.map((course) => (
                  <Tr key={course.id}>
                    <Td>
                      <p className="font-medium text-navy-900">
                        {course.title}
                      </p>
                      <p className="text-xs text-muted">{course.code}</p>
                    </Td>

                    <Td className="text-muted">{course.faculty}</Td>

                    <Td align="center" className="tabular text-muted">
                      {course.credits}
                    </Td>

                    <Td>
                      <div className="flex items-center gap-2">
                        <ProgressBar
                          value={course.attendancePct}
                          tone={attendanceTone(course.attendancePct)}
                          className="w-24"
                        />

                        <span className="w-12 text-xs font-semibold text-navy-800 tabular">
                          {formatPercent(course.attendancePct)}
                        </span>

                        <span className="text-xs text-muted">
                          ({course.sessions} classes)
                        </span>
                      </div>
                    </Td>

                    <Td>
                      <div className="flex items-center gap-2">
                        <ProgressBar
                          value={course.score}
                          tone={scoreTone(course.score)}
                          className="w-24"
                        />

                        <span className="w-12 text-xs font-semibold text-navy-800 tabular">
                          {formatPercent(course.score)}
                        </span>

                        <span className="text-xs text-muted">
                          ({course.assessments} assessments)
                        </span>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </Card>

          {/* RISK ASSESSMENT */}
          {risk && (
            <Card>
              <CardHeader
                action={
                  <Badge
                    variant={
                      risk.band === 'high'
                        ? 'danger'
                        : risk.band === 'medium'
                          ? 'warning'
                          : 'success'
                    }
                    size="sm"
                    dot
                  >
                    {risk.band === 'high'
                      ? 'High risk'
                      : risk.band === 'medium'
                        ? 'Medium risk'
                        : 'Low risk'}
                  </Badge>
                }
              >
                <CardTitle>Risk assessment</CardTitle>
                <CardDescription>
                  Rule-based classification and the monthly attendance behind it
                </CardDescription>
              </CardHeader>

              <div className="grid gap-5 px-5 py-4 lg:grid-cols-2">
                <div className="space-y-3">
                  <div>
                    <p className="eyebrow">Reasons</p>

                    {risk.reasons.length === 0 ? (
                      <p className="mt-1 text-sm text-brand-900">
                        Attendance and marks are above both thresholds.
                      </p>
                    ) : (
                      <ul className="mt-1 space-y-1.5">
                        {risk.reasons.map((reason) => (
                          <li
                            key={reason.code}
                            className="rounded-md border border-line bg-canvas/50 px-3 py-2"
                          >
                            <p className="text-sm font-semibold text-navy-900">
                              {reason.label}
                            </p>

                            <p className="text-xs text-muted">
                              {reason.detail}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <p className="eyebrow">Recommended interventions</p>

                    <ul className="mt-1 list-disc pl-4 text-xs text-navy-800">
                      {risk.recommendations.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>

                  {risk.monthly.length > 0 && (
                    <div>
                      <p className="eyebrow">Monthly attendance</p>

                      <ul className="mt-1.5 space-y-1.5">
                        {risk.monthly.map((month) => (
                          <li
                            key={month.month}
                            className="flex items-center gap-2"
                          >
                            <span className="w-24 text-[11px] text-muted">
                              {new Intl.DateTimeFormat('en-GB', {
                                month: 'short',
                                year: '2-digit',
                              }).format(new Date(month.month))}
                            </span>

                            <ProgressBar
                              value={month.attendancePct}
                              tone={attendanceTone(month.attendancePct)}
                              className="flex-1"
                            />

                            <span className="w-12 text-right text-[11px] font-semibold text-navy-800 tabular">
                              {formatPercent(month.attendancePct)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <p className="eyebrow">
                      Faculty feedback and interventions
                    </p>

                    {risk.interventions.length === 0 ? (
                      <p className="mt-1 text-sm text-muted">
                        No notes recorded yet.
                      </p>
                    ) : (
                      <ul className="mt-1 space-y-2">
                        {risk.interventions.map((entry) => (
                          <li
                            key={entry.id}
                            className="rounded-md border border-line px-3 py-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-navy-900">
                                {entry.area}
                              </p>

                              <Badge
                                variant={
                                  entry.resolved
                                    ? 'success'
                                    : entry.riskBand === 'high'
                                      ? 'danger'
                                      : 'neutral'
                                }
                                size="sm"
                              >
                                {entry.resolved ? 'Resolved' : entry.riskBand}
                              </Badge>
                            </div>

                            <p className="mt-1 text-xs text-navy-800">
                              {entry.note}
                            </p>

                            {entry.recommendation && (
                              <p className="mt-1 text-xs text-muted">
                                Action: {entry.recommendation}
                              </p>
                            )}

                            <p className="mt-1 text-[11px] text-navy-300">
                              {entry.authorName} · {formatDate(entry.createdAt)}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {isStaff && (
                    <form
                      onSubmit={saveNote}
                      className="space-y-2 rounded-md border border-line bg-canvas/40 px-3 py-3"
                    >
                      <p className="eyebrow">Add a note</p>

                      <Textarea
                        aria-label="Observation"
                        value={note.note}
                        onChange={(event) =>
                          setNote({ ...note, note: event.target.value })
                        }
                        rows={2}
                        placeholder="What did you observe?"
                        required
                      />

                      <Textarea
                        aria-label="Recommended action"
                        value={note.recommendation}
                        onChange={(event) =>
                          setNote({
                            ...note,
                            recommendation: event.target.value,
                          })
                        }
                        rows={2}
                        placeholder="Recommended action"
                      />

                      <Button type="submit" size="sm" loading={savingNote}>
                        Save note
                      </Button>
                    </form>
                  )}
                </div>
              </div>
            </Card>
          )}

          {/* ASSIGNMENT HISTORY */}
          {student.assignments.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Assignment history</CardTitle>
                <CardDescription>
                  Submitted work, marks and feedback
                </CardDescription>
              </CardHeader>

              <Table>
                <THead>
                  <Tr>
                    <Th>Assignment</Th>
                    <Th>Course</Th>
                    <Th>Due</Th>
                    <Th align="center">Status</Th>
                    <Th align="right">Marks</Th>
                  </Tr>
                </THead>

                <TBody>
                  {student.assignments.map((assignment) => (
                    <Tr key={assignment.id}>
                      <Td>
                        <p className="font-medium text-navy-900">
                          {assignment.title}
                        </p>

                        {assignment.feedback && (
                          <p className="max-w-md whitespace-normal text-xs text-muted">
                            {assignment.feedback}
                          </p>
                        )}
                      </Td>

                      <Td className="text-muted">{assignment.course}</Td>

                      <Td className="text-muted">
                        {formatDate(assignment.dueDate)}
                      </Td>

                      <Td align="center">
                        <Badge
                          variant={
                            assignment.status === 'graded'
                              ? 'success'
                              : assignment.status === 'submitted'
                                ? 'brand'
                                : 'neutral'
                          }
                          size="sm"
                        >
                          {assignment.status}
                        </Badge>
                      </Td>

                      <Td align="right" className="tabular">
                        {assignment.marks ?? '—'} / {assignment.maxMarks}
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </Card>
          )}

          {/* RECENT ATTENDANCE */}
          <Card>
            <CardHeader>
              <CardTitle>Recent attendance</CardTitle>
              <CardDescription>
                The last twelve marked classes
              </CardDescription>
            </CardHeader>

            <ul className="grid gap-x-8 gap-y-2 px-5 py-4 sm:grid-cols-2">
              {student.recentAttendance.map((record) => (
                <li
                  key={record.id}
                  className="flex items-center justify-between gap-3 border-b border-line/70 py-2 last:border-0"
                >
                  <span className="text-sm text-navy-800">
                    {formatDate(record.date)}
                    {record.course ? ` · ${record.course}` : ''}
                  </span>

                  <Badge
                    variant={statusVariant[record.status] || 'neutral'}
                    size="sm"
                    dot
                  >
                    {record.status}
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
