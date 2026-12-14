import { useCallback, useState } from 'react';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import ProgressBar from '../components/ui/ProgressBar';
import { Card, CardContent } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { createFaculty, fetchFaculty } from '../api/features.api';
import { useToast } from '../context/toastStore';
import { formatNumber, formatPercent } from '../lib/format';
import { attendanceTone, scoreTone } from '../lib/risk';
import { PlusIcon, UserIcon } from '../components/icons';

const emptyForm = {
  name: '',
  email: '',
  employeeId: '',
  designation: 'Assistant Professor',
  office: '',
  password: '',
};

/** Faculty directory with the real teaching figures behind each profile. */
export default function FacultyPage() {
  const load = useCallback(() => fetchFaculty(), []);
  const { data, loading, error, reload } = useApi(load);
  const { success, error: toastError } = useToast();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const faculty = data?.data || [];

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');

    try {
      await createFaculty({
        ...form,
        ...(form.password ? { password: form.password } : {}),
      });
      success(`${form.name} added with a sign-in account`);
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

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Teaching · Faculty"
        title="Faculty directory"
        description="Every teacher with their assigned courses, student load and evaluation queue, read from the live records."
        actions={
          <Button onClick={() => setOpen(true)} leftIcon={<PlusIcon size={16} />}>
            Add faculty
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

      {!loading && !error && faculty.length === 0 && (
        <Card>
          <EmptyState
            icon={<UserIcon />}
            title="No faculty records yet"
            description="Add a faculty member to assign courses and start the evaluation queue."
          />
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {faculty.map((member) => (
          <Card key={member._id} className="flex flex-col">
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-semibold text-navy-900">
                  {member.name}
                </p>
                <p className="mt-0.5 truncate text-sm text-muted">{member.designation}</p>
              </div>
              <Badge variant="brand" size="sm">
                {member.employeeId}
              </Badge>
            </div>

            <CardContent className="flex-1 space-y-4">
              <p className="text-xs text-muted">
                {member.department} · {member.office || 'Office not set'}
                <br />
                {member.email}
              </p>

              <div className="flex flex-wrap gap-1.5">
                {member.courses.length === 0 && (
                  <span className="text-xs text-muted">No courses assigned</span>
                )}
                {member.courses.map((course) => (
                  <span
                    key={course.id}
                    className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-navy-800 ring-1 ring-inset ring-navy-700/10"
                  >
                    {course.code}
                  </span>
                ))}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-muted">Course attendance</span>
                  <span className="font-semibold text-navy-800 tabular">
                    {formatPercent(member.attendancePct)}
                  </span>
                </div>
                <ProgressBar
                  value={member.attendancePct}
                  tone={attendanceTone(member.attendancePct)}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-muted">Average score</span>
                  <span className="font-semibold text-navy-800 tabular">
                    {formatPercent(member.averageScore)}
                  </span>
                </div>
                <ProgressBar value={member.averageScore} tone={scoreTone(member.averageScore)} />
              </div>
            </CardContent>

            <div className="flex items-center justify-between border-t border-line px-5 py-3 text-xs text-muted">
              <span>{formatNumber(member.students)} students</span>
              <span>
                {member.pendingEvaluations === 0
                  ? 'No work waiting'
                  : `${member.pendingEvaluations} to evaluate`}
              </span>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add faculty"
        description="This creates the profile and a sign-in account for the faculty member."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button form="faculty-form" type="submit" loading={saving}>
              Create account
            </Button>
          </>
        }
      >
        <form id="faculty-form" onSubmit={submit} className="space-y-4">
          {formError && (
            <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {formError}
            </p>
          )}

          <Input
            label="Full name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            placeholder="Dr. Asha Menon"
            required
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Employee id"
              value={form.employeeId}
              onChange={(event) => setForm({ ...form, employeeId: event.target.value })}
              placeholder="FAC-107"
              required
            />
            <Input
              label="Designation"
              value={form.designation}
              onChange={(event) => setForm({ ...form, designation: event.target.value })}
            />
          </div>

          <Input
            label="College email"
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            placeholder="asha.menon@college.edu"
            required
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Office"
              value={form.office}
              onChange={(event) => setForm({ ...form, office: event.target.value })}
              placeholder="Block A · 215"
            />
            <Input
              label="Temporary password"
              type="password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              hint="Leave blank to use Faculty@123"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
