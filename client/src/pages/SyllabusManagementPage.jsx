import { useCallback, useState } from 'react';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import ProgressBar from '../components/ui/ProgressBar';
import Select from '../components/ui/Select';
import Textarea from '../components/ui/Textarea';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { useToast } from '../context/toastStore';
import { fetchCourses } from '../api/academics.api';
import { fetchFaculty } from '../api/features.api';
import {
  createSyllabus,
  deleteSyllabus,
  fetchSyllabi,
  updateSyllabus,
} from '../api/syllabus.api';
import { formatDate, formatPercent } from '../lib/format';
import {
  durationLabel,
  progressTone,
  statusLabel,
  statusVariant,
  toDateInput,
} from '../lib/syllabus';
import { BookIcon, PlusIcon } from '../components/icons';

let topicKeySeed = 0;

const newTopic = (unitNumber = 1, unitTitle = '') => ({
  key: `new-${(topicKeySeed += 1)}`,
  id: null,
  unitNumber,
  unitTitle,
  title: '',
  description: '',
  plannedDate: '',
  estimatedDuration: '',
});

const defaultAcademicYear = () => {
  const now = new Date();
  const start = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
};

const emptyForm = () => ({
  id: null,
  course: '',
  faculty: '',
  academicYear: defaultAcademicYear(),
  semester: 5,
  topics: [newTopic()],
});

/** Admin view: create, edit, reassign and delete course syllabi. */
export default function SyllabusManagementPage() {
  const { success, error: toastError } = useToast();

  const load = useCallback(async () => {
    const [syllabi, courses, faculty] = await Promise.all([
      fetchSyllabi(),
      fetchCourses(),
      fetchFaculty(),
    ]);
    return {
      syllabi: syllabi.data || [],
      courses: courses.data || [],
      faculty: faculty.data || [],
    };
  }, []);

  const { data, loading, error, reload } = useApi(load);
  const syllabi = data?.syllabi || [];
  const courses = data?.courses || [];
  const facultyList = data?.faculty || [];

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const openCreate = () => {
    setForm(emptyForm());
    setFormError('');
    setOpen(true);
  };

  const openEdit = (syllabus) => {
    setForm({
      id: syllabus.id,
      course: syllabus.course.id,
      faculty: syllabus.faculty.id,
      academicYear: syllabus.academicYear,
      semester: syllabus.semester,
      topics: syllabus.topics.map((topic) => ({
        key: topic.id,
        id: topic.id,
        unitNumber: topic.unitNumber,
        unitTitle: topic.unitTitle,
        title: topic.title,
        description: topic.description || '',
        plannedDate: toDateInput(topic.plannedDate),
        estimatedDuration: topic.estimatedDuration ?? '',
      })),
    });
    setFormError('');
    setOpen(true);
  };

  const changeCourse = (value) => {
    const selected = courses.find((course) => String(course.id) === String(value));
    setForm((current) => ({
      ...current,
      course: value,
      // A new syllabus starts with the semester of the course.
      semester: current.id ? current.semester : selected?.semester || current.semester,
    }));
  };

  const updateTopic = (key, field, value) => {
    setForm((current) => ({
      ...current,
      topics: current.topics.map((topic) =>
        topic.key === key ? { ...topic, [field]: value } : topic
      ),
    }));
  };

  const addTopic = () => {
    setForm((current) => {
      const last = current.topics[current.topics.length - 1];
      return {
        ...current,
        topics: [
          ...current.topics,
          newTopic(last?.unitNumber || 1, last?.unitTitle || ''),
        ],
      };
    });
  };

  const removeTopic = (key) => {
    setForm((current) => ({
      ...current,
      topics: current.topics.filter((topic) => topic.key !== key),
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');

    const payload = {
      course: form.course,
      faculty: form.faculty,
      academicYear: form.academicYear,
      semester: Number(form.semester),
      topics: form.topics.map((topic) => ({
        ...(topic.id ? { id: topic.id } : {}),
        unitNumber: Number(topic.unitNumber),
        unitTitle: topic.unitTitle,
        title: topic.title,
        description: topic.description,
        plannedDate: topic.plannedDate,
        estimatedDuration:
          topic.estimatedDuration === '' ? null : Number(topic.estimatedDuration),
      })),
    };

    try {
      if (form.id) {
        await updateSyllabus(form.id, payload);
        success('Syllabus updated');
      } else {
        await createSyllabus(payload);
        success('Syllabus created and assigned');
      }
      setOpen(false);
      reload();
    } catch (submitError) {
      setFormError(submitError.message);
      toastError(submitError.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (syllabus) => {
    const label = `${syllabus.course.code} · ${syllabus.faculty.name}`;
    if (!window.confirm(`Delete the syllabus for ${label}? Saved progress for it is removed too.`)) {
      return;
    }

    try {
      await deleteSyllabus(syllabus.id);
      success('Syllabus removed');
      reload();
    } catch (removeError) {
      toastError(removeError.message);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Teaching · Syllabus"
        title="Syllabus management"
        description="Create a syllabus for a course, assign it to a faculty member and follow the teaching progress topic by topic."
        actions={
          <Button onClick={openCreate} leftIcon={<PlusIcon size={16} />}>
            Create syllabus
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

      {!loading && !error && syllabi.length === 0 && (
        <Card>
          <EmptyState
            icon={<BookIcon />}
            title="No syllabi yet"
            description="Create the first syllabus, choose a course and assign it to a faculty member."
            action={
              <Button onClick={openCreate} leftIcon={<PlusIcon size={16} />}>
                Create syllabus
              </Button>
            }
          />
        </Card>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        {syllabi.map((syllabus) => (
          <Card key={syllabus.id} className="flex flex-col">
            <CardHeader
              action={
                <Badge variant="brand" size="sm">
                  {syllabus.academicYear} · Sem {syllabus.semester}
                </Badge>
              }
            >
              <CardTitle>
                {syllabus.course.code} · {syllabus.course.title}
              </CardTitle>
              <CardDescription>
                {syllabus.faculty.name} · {syllabus.faculty.employeeId}
              </CardDescription>
            </CardHeader>

            <CardContent className="flex-1 space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-muted">
                    Completion · {syllabus.progress.completed} of {syllabus.progress.total} topics
                  </span>
                  <span className="font-semibold text-navy-800 tabular">
                    {formatPercent(syllabus.progress.completionPct)}
                  </span>
                </div>
                <ProgressBar
                  value={syllabus.progress.completionPct}
                  tone={progressTone(syllabus.progress.completionPct)}
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Badge variant="success" size="sm" dot>
                  Completed {syllabus.progress.completed}
                </Badge>
                <Badge variant="neutral" size="sm" dot>
                  Pending {syllabus.progress.pending}
                </Badge>
                {syllabus.progress.overdue > 0 && (
                  <Badge variant="danger" size="sm" dot>
                    Overdue {syllabus.progress.overdue}
                  </Badge>
                )}
              </div>
            </CardContent>

            <details className="border-t border-line">
              <summary className="cursor-pointer px-5 py-3 text-sm font-medium text-navy-800 hover:bg-canvas/40">
                View topics ({syllabus.progress.total})
              </summary>
              <Table>
                <THead>
                  <Tr>
                    <Th>Unit</Th>
                    <Th>Topic</Th>
                    <Th>Planned</Th>
                    <Th align="center">Status</Th>
                  </Tr>
                </THead>
                <TBody>
                  {syllabus.topics.map((topic) => (
                    <Tr key={topic.id}>
                      <Td className="text-muted">
                        Unit {topic.unitNumber}
                        <p className="text-xs text-muted">{topic.unitTitle}</p>
                      </Td>
                      <Td className="max-w-[260px] whitespace-normal">
                        <p className="font-medium text-navy-900">{topic.title}</p>
                        {topic.description && (
                          <p className="mt-0.5 text-xs text-muted">{topic.description}</p>
                        )}
                        {topic.completionNote && (
                          <p className="mt-0.5 text-xs text-muted">Note: {topic.completionNote}</p>
                        )}
                      </Td>
                      <Td className="text-muted">
                        {formatDate(topic.plannedDate)}
                        <p className="text-xs text-muted">{durationLabel(topic.estimatedDuration)}</p>
                      </Td>
                      <Td align="center">
                        <Badge variant={statusVariant(topic.status)} size="sm" dot>
                          {statusLabel(topic.status)}
                        </Badge>
                        {topic.status === 'completed' && topic.completedAt && (
                          <p className="mt-1 text-[11px] text-muted">
                            {formatDate(topic.completedAt)}
                          </p>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </details>

            <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
              <Button size="sm" variant="outline" onClick={() => openEdit(syllabus)}>
                Edit syllabus
              </Button>
              <Button size="sm" variant="ghost" onClick={() => remove(syllabus)}>
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="xl"
        title={form.id ? 'Edit syllabus' : 'Create syllabus'}
        description="Choose the course and faculty member, then add the units and topics with their planned dates."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button form="syllabus-form" type="submit" loading={saving}>
              {form.id ? 'Save changes' : 'Create syllabus'}
            </Button>
          </>
        }
      >
        <form id="syllabus-form" onSubmit={submit} className="space-y-4">
          {formError && (
            <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">{formError}</p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Course"
              value={form.course}
              onChange={(event) => changeCourse(event.target.value)}
              options={courses.map((course) => ({
                value: course.id,
                label: `${course.code} · ${course.title}`,
              }))}
              placeholder="Choose a course"
              required
            />
            <Select
              label="Assign to faculty"
              value={form.faculty}
              onChange={(event) => setForm({ ...form, faculty: event.target.value })}
              options={facultyList.map((member) => ({
                value: member._id,
                label: `${member.name} · ${member.employeeId}`,
              }))}
              placeholder="Choose a faculty member"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Academic year"
              value={form.academicYear}
              onChange={(event) => setForm({ ...form, academicYear: event.target.value })}
              placeholder="2026-27"
              required
            />
            <Select
              label="Semester"
              value={String(form.semester)}
              onChange={(event) => setForm({ ...form, semester: Number(event.target.value) })}
              options={Array.from({ length: 8 }, (_, index) => ({
                value: String(index + 1),
                label: `Semester ${index + 1}`,
              }))}
            />
            <div className="hidden sm:block" />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-navy-900">Units and topics</p>
              <p className="text-xs text-muted">
                Topics with the same unit number form one unit. Dates are used to find today and
                overdue work.
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={addTopic} leftIcon={<PlusIcon size={14} />}>
              Add topic
            </Button>
          </div>

          <div className="space-y-3">
            {form.topics.map((topic, index) => (
              <div
                key={topic.key}
                className="space-y-3 rounded-lg border border-line bg-canvas/40 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-navy-900">
                    Topic {index + 1}
                    {topic.id && (
                      <span className="ml-2 text-xs font-normal text-muted">Saved progress kept</span>
                    )}
                  </p>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeTopic(topic.key)}
                    disabled={form.topics.length === 1}
                  >
                    Remove
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-[140px_minmax(0,1fr)]">
                  <Input
                    label="Unit number"
                    type="number"
                    min="1"
                    max="30"
                    value={topic.unitNumber}
                    onChange={(event) => updateTopic(topic.key, 'unitNumber', event.target.value)}
                    required
                  />
                  <Input
                    label="Unit title"
                    value={topic.unitTitle}
                    onChange={(event) => updateTopic(topic.key, 'unitTitle', event.target.value)}
                    placeholder="Arrays and linked lists"
                    required
                  />
                </div>

                <Input
                  label="Topic title"
                  value={topic.title}
                  onChange={(event) => updateTopic(topic.key, 'title', event.target.value)}
                  placeholder="Traversal and insertion"
                  required
                />

                <Textarea
                  label="Topic description"
                  rows={2}
                  value={topic.description}
                  onChange={(event) => updateTopic(topic.key, 'description', event.target.value)}
                  placeholder="What the class covers and what students should be able to do."
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Planned teaching date"
                    type="date"
                    value={topic.plannedDate}
                    onChange={(event) => updateTopic(topic.key, 'plannedDate', event.target.value)}
                    required
                  />
                  <Input
                    label="Estimated duration (minutes)"
                    type="number"
                    min="1"
                    max="600"
                    value={topic.estimatedDuration}
                    onChange={(event) =>
                      updateTopic(topic.key, 'estimatedDuration', event.target.value)
                    }
                    placeholder="Optional, e.g. 45"
                  />
                </div>
              </div>
            ))}
          </div>
        </form>
      </Modal>
    </div>
  );
}
