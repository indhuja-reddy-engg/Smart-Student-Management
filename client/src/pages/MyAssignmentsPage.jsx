import { useCallback, useState } from 'react';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import Textarea from '../components/ui/Textarea';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { useToast } from '../context/toastStore';
import { fetchAssignments, submitAssignment } from '../api/features.api';
import { formatDate, formatPercent } from '../lib/format';
import { cn } from '../lib/cn';
import { ClipboardIcon } from '../components/icons';

const tabs = [
  { key: 'open', label: 'To do' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'graded', label: 'Graded' },
];

const stateOf = (item) => {
  if (!item.mySubmission) return 'open';
  return item.mySubmission.status === 'graded' ? 'graded' : 'submitted';
};

/** Student view of assigned work, with submission and feedback. */
export default function MyAssignmentsPage() {
  const load = useCallback(() => fetchAssignments(), []);
  const { data, loading, error, reload } = useApi(load);
  const { success, error: toastError } = useToast();

  const [tab, setTab] = useState('open');
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState({ content: '', link: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const assignments = data?.data || [];
  const counts = {
    open: assignments.filter((item) => stateOf(item) === 'open').length,
    submitted: assignments.filter((item) => stateOf(item) === 'submitted').length,
    graded: assignments.filter((item) => stateOf(item) === 'graded').length,
  };

  const visible = assignments.filter((item) => stateOf(item) === tab);

  const openSubmit = (item) => {
    setTarget(item);
    setForm({ content: item.mySubmission?.content || '', link: item.mySubmission?.link || '' });
    setFormError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');

    try {
      await submitAssignment(target.id, form);
      success('Submission saved');
      setTarget(null);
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
        eyebrow="Academic · Assignments"
        title="My assignments"
        description="Work set for your enrolled courses. Submitting after the deadline is recorded as late."
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset transition-colors',
              tab === item.key
                ? 'bg-navy-800 text-paper ring-navy-800'
                : 'bg-paper text-navy-700 ring-line hover:bg-canvas'
            )}
          >
            {item.label}
            <span
              className={cn(
                'rounded-full px-1.5 text-[11px] tabular',
                tab === item.key ? 'bg-navy-700 text-paper' : 'bg-canvas text-muted'
              )}
            >
              {counts[item.key]}
            </span>
          </button>
        ))}
      </div>

      {loading && (
        <Card>
          <LoadingState rows={4} />
        </Card>
      )}

      {error && (
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      )}

      {!loading && !error && visible.length === 0 && (
        <Card>
          <EmptyState
            icon={<ClipboardIcon />}
            title={
              tab === 'open'
                ? 'Nothing is waiting for you'
                : tab === 'submitted'
                  ? 'No submissions are waiting for marks'
                  : 'No graded work yet'
            }
            description={
              tab === 'open'
                ? 'Every assignment in your courses is submitted.'
                : 'This list fills as your work moves through the course.'
            }
          />
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {visible.map((item) => {
          const submission = item.mySubmission;
          return (
            <Card key={item.id} className="flex flex-col">
              <CardHeader
                action={
                  <Badge
                    variant={
                      submission
                        ? submission.status === 'graded'
                          ? 'success'
                          : 'brand'
                        : item.overdue
                          ? 'danger'
                          : 'warning'
                    }
                    size="sm"
                    dot
                  >
                    {submission
                      ? submission.status === 'graded'
                        ? 'Graded'
                        : submission.late
                          ? 'Submitted late'
                          : 'Submitted'
                      : item.overdue
                        ? 'Overdue'
                        : 'Open'}
                  </Badge>
                }
              >
                <CardTitle className="text-base">{item.title}</CardTitle>
                <CardDescription>
                  {item.course?.code} · {item.course?.title}
                </CardDescription>
              </CardHeader>

              <div className="flex-1 space-y-3 px-5 py-4">
                {item.description && (
                  <p className="text-sm leading-relaxed text-navy-800">{item.description}</p>
                )}

                <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted">
                  <span>
                    Due <span className="font-semibold text-navy-800">{formatDate(item.dueDate)}</span>
                  </span>
                  <span>
                    Out of{' '}
                    <span className="font-semibold text-navy-800">{item.maxMarks} marks</span>
                  </span>
                </div>

                {submission?.status === 'graded' && (
                  <div className="rounded-md border border-line bg-canvas/60 px-3 py-2">
                    <p className="text-sm font-semibold text-navy-900">
                      {submission.marks}/{item.maxMarks} ·{' '}
                      {formatPercent((submission.marks / item.maxMarks) * 100)}
                    </p>
                    {submission.feedback && (
                      <p className="mt-1 text-xs text-navy-700">{submission.feedback}</p>
                    )}
                  </div>
                )}

                {submission?.status !== 'graded' && submission && (
                  <p className="text-xs text-muted">
                    Submitted {formatDate(submission.submittedAt)}
                    {submission.late ? ' (late)' : ''}. You can update it until it is graded.
                  </p>
                )}
              </div>

              <div className="border-t border-line px-5 py-3">
                {submission?.status === 'graded' ? (
                  <span className="text-xs text-muted">Marks are final for this submission.</span>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => openSubmit(item)}>
                    {submission ? 'Update submission' : 'Submit work'}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={target ? target.title : ''}
        description={
          target
            ? `${target.course?.code} · due ${formatDate(target.dueDate)} · out of ${target.maxMarks}`
            : ''
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button form="submission-form" type="submit" loading={saving}>
              Save submission
            </Button>
          </>
        }
      >
        <form id="submission-form" onSubmit={submit} className="space-y-4">
          {formError && (
            <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">{formError}</p>
          )}

          <Textarea
            label="Your answer"
            value={form.content}
            onChange={(event) => setForm({ ...form, content: event.target.value })}
            rows={5}
            hint="Write a summary or the full answer. Add a link if your work lives elsewhere."
          />

          <Input
            label="Link to your work"
            value={form.link}
            onChange={(event) => setForm({ ...form, link: event.target.value })}
            placeholder="https://drive.google.com/…"
          />
        </form>
      </Modal>
    </div>
  );
}
