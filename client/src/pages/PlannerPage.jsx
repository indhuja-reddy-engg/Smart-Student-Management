import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Select from '../components/ui/Select';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { useAuth } from '../context/authStore';
import { useToast } from '../context/toastStore';
import {
  approvePlan,
  deletePlanSession,
  disconnectCalendar,
  fetchCalendarStatus,
  fetchCalendarAuthUrl,
  fetchPlan,
  generatePlan,
  saveStudyPreferences,
  syncCalendar,
  updatePlanSession,
} from '../api/features.api';
import { cn } from '../lib/cn';
import { CalendarIcon, CheckIcon, RefreshIcon } from '../components/icons';

const hours = Array.from({ length: 18 }, (_, index) => index + 5);
const durations = [30, 45, 60, 90, 120];

const dayLabel = (date) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: '2-digit', month: 'short' }).format(
    new Date(`${date}T00:00:00`)
  );

const timeLabel = (session) => {
  const end = session.start + Math.ceil(session.minutes / 60);
  return `${String(session.start).padStart(2, '0')}:00 – ${String(end).padStart(2, '0')}:00`;
};

/** Seven day cells from the plan week, each holding its own sessions. */
function buildDays(weekStart, sessions) {
  const start = new Date(`${weekStart}T00:00:00`);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start.getTime() + index * 86400000);
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate()
    ).padStart(2, '0')}`;
    return { iso, sessions: sessions.filter((session) => session.date === iso) };
  });
}

/** Weekly study plan built from real deadlines, marks and exams. */
export default function PlannerPage() {
  const { user, refresh: refreshSession } = useAuth();
  const { success, error: toastError } = useToast();
  const [searchParams] = useSearchParams();

  const plan = useApi(useCallback(() => fetchPlan(), []));
  const calendar = useApi(useCallback(() => fetchCalendarStatus(), []));

  const prefs = user?.studyPreferences || {
    startHour: 17,
    endHour: 21,
    sessionMinutes: 45,
    maxSessionsPerDay: 2,
  };
  const [form, setForm] = useState(prefs);
  const [busy, setBusy] = useState('');
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ start: 17, minutes: 45, done: false });

  const data = plan.data?.data;
  const calendarData = calendar.data?.data;
  const calendarMessage = searchParams.get('calendar');

  const sessions = data?.sessions || [];

  const days = data ? buildDays(data.weekStart, sessions) : [];

  const generate = async () => {
    setBusy('generate');
    try {
      const result = await generatePlan();
      success(
        result.data ? 'A draft plan is ready. Check it, then approve it.' : result.message
      );
      plan.reload();
    } catch (error) {
      toastError(error.message);
    } finally {
      setBusy('');
    }
  };

  const approve = async () => {
    setBusy('approve');
    try {
      await approvePlan(true);
      success('Plan approved. You can now sync it to Google Calendar.');
      plan.reload();
    } catch (error) {
      toastError(error.message);
    } finally {
      setBusy('');
    }
  };

  const savePrefs = async (event) => {
    event.preventDefault();
    setBusy('prefs');
    try {
      await saveStudyPreferences({
        startHour: Number(form.startHour),
        endHour: Number(form.endHour),
        sessionMinutes: Number(form.sessionMinutes),
        maxSessionsPerDay: Number(form.maxSessionsPerDay),
      });
      success('Study preferences saved. Generate the plan again to use them.');
      await refreshSession();
    } catch (error) {
      toastError(error.message);
    } finally {
      setBusy('');
    }
  };

  const saveSession = async (event) => {
    event.preventDefault();
    setBusy('session');
    try {
      await updatePlanSession(editTarget.id, {
        start: Number(editForm.start),
        minutes: Number(editForm.minutes),
        done: editForm.done,
      });
      success('Study session updated');
      setEditTarget(null);
      plan.reload();
    } catch (error) {
      toastError(error.message);
    } finally {
      setBusy('');
    }
  };

  const removeSession = async (session) => {
    try {
      await deletePlanSession(session.id);
      success('Session removed');
      plan.reload();
    } catch (error) {
      toastError(error.message);
    }
  };

  const connect = async () => {
    try {
      const result = await fetchCalendarAuthUrl();
      window.location.href = result.data.url;
    } catch (error) {
      toastError(error.message);
    }
  };

  const sync = async () => {
    setBusy('sync');
    try {
      const result = await syncCalendar();
      success(
        `${result.data.created} events added, ${result.data.skipped} already present.`
      );
      calendar.reload();
    } catch (error) {
      toastError(error.message);
    } finally {
      setBusy('');
    }
  };

  const disconnect = async () => {
    setBusy('disconnect');
    try {
      await disconnectCalendar();
      success('Calendar disconnected');
      calendar.reload();
    } catch (error) {
      toastError(error.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Study support · Planner"
        title="Smart study planner"
        description="A weekly plan from your own deadlines, weakest subjects and examinations. Edit it, approve it, then send it to your calendar."
        actions={
          <>
            <Button
              variant="outline"
              onClick={generate}
              loading={busy === 'generate'}
              leftIcon={<RefreshIcon size={15} />}
            >
              Generate plan
            </Button>
            {data && !data.approved && (
              <Button onClick={approve} loading={busy === 'approve'} leftIcon={<CheckIcon size={15} />}>
                Approve plan
              </Button>
            )}
          </>
        }
      />

      {calendarMessage && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 rounded-md border px-4 py-2 text-sm',
            calendarMessage === 'connected'
              ? 'border-brand-200 bg-brand-50 text-brand-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          )}
        >
          <span>
            {calendarMessage === 'connected'
              ? 'Google Calendar is connected. Press Sync to send your approved sessions.'
              : 'The Google Calendar connection did not complete. Try again, or check the server configuration.'}
          </span>
          <Link to="/portal/planner" className="text-xs font-semibold underline">
            Dismiss
          </Link>
        </div>
      )}

      {plan.loading && (
        <Card>
          <LoadingState rows={5} />
        </Card>
      )}

      {plan.error && (
        <Card>
          <ErrorState message={plan.error} onRetry={plan.reload} />
        </Card>
      )}

      {!plan.loading && !plan.error && !data && (
        <Card className="px-6 py-10 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-navy-100 text-navy-600">
            <CalendarIcon size={22} />
          </span>
          <p className="mt-4 font-display text-lg font-semibold text-navy-900">
            No plan for this week yet
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">
            Generate a plan and the scheduler will place short sessions between your study
            hours, weakest subject first. Sessions never overlap.
          </p>
          <Button className="mt-5" onClick={generate} loading={busy === 'generate'}>
            Generate my week
          </Button>
        </Card>
      )}

      {data && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={data.approved ? 'success' : 'warning'} dot>
              {data.approved ? 'Approved' : 'Draft'}
            </Badge>
            <Badge variant="neutral" size="sm">
              Week of {dayLabel(data.weekStart)}
            </Badge>
            <Badge variant="neutral" size="sm">
              {sessions.length} sessions
            </Badge>
            <Badge variant="neutral" size="sm">
              Built by fixed rules
            </Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {days.map((day) => (
              <Card key={day.iso} className="flex min-h-[160px] flex-col">
                <div className="border-b border-line px-4 py-2.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                    {dayLabel(day.iso)}
                  </p>
                </div>

                <div className="flex-1 space-y-2 px-3 py-3">
                  {day.sessions.length === 0 && (
                    <p className="px-1 pt-2 text-xs text-navy-300">No session</p>
                  )}

                  {day.sessions.map((session) => (
                    <div
                      key={session.id}
                      className={cn(
                        'rounded-md border px-2.5 py-2',
                        session.done
                          ? 'border-brand-200 bg-brand-50/70'
                          : 'border-line bg-canvas/50'
                      )}
                    >
                      <p className="text-[11px] font-semibold text-brand-800 tabular">
                        {timeLabel(session)}
                      </p>
                      <p
                        className={cn(
                          'mt-0.5 text-xs leading-snug text-navy-900',
                          session.done && 'line-through opacity-70'
                        )}
                      >
                        {session.title}
                      </p>
                      {session.reason && (
                        <p className="mt-0.5 text-[11px] text-muted">{session.reason}</p>
                      )}

                      <div className="mt-1.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditTarget(session);
                            setEditForm({
                              start: session.start,
                              minutes: session.minutes,
                              done: session.done,
                            });
                          }}
                          className="text-[11px] font-medium text-navy-700 underline-offset-2 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSession(session)}
                          className="text-[11px] font-medium text-rose-700 underline-offset-2 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Study preferences</CardTitle>
            <CardDescription>
              The scheduler fits sessions between these hours and never overlaps them.
            </CardDescription>
          </CardHeader>

          <form onSubmit={savePrefs} className="grid gap-4 px-5 py-4 sm:grid-cols-2">
            <Select
              label="Start studying at"
              value={String(form.startHour)}
              onChange={(event) => setForm({ ...form, startHour: event.target.value })}
              options={hours
                .filter((hour) => hour < 22)
                .map((hour) => ({ value: String(hour), label: `${hour}:00` }))}
            />

            <Select
              label="Stop by"
              value={String(form.endHour)}
              onChange={(event) => setForm({ ...form, endHour: event.target.value })}
              options={hours
                .filter((hour) => hour > 6)
                .map((hour) => ({ value: String(hour), label: `${hour}:00` }))}
            />

            <Select
              label="Session length"
              value={String(form.sessionMinutes)}
              onChange={(event) => setForm({ ...form, sessionMinutes: event.target.value })}
              options={durations.map((minutes) => ({
                value: String(minutes),
                label: `${minutes} minutes`,
              }))}
            />

            <Select
              label="Sessions per day"
              value={String(form.maxSessionsPerDay)}
              onChange={(event) => setForm({ ...form, maxSessionsPerDay: event.target.value })}
              options={[1, 2, 3, 4].map((count) => ({
                value: String(count),
                label: `${count} session${count === 1 ? '' : 's'}`,
              }))}
            />

            <div className="sm:col-span-2">
              <Button type="submit" loading={busy === 'prefs'}>
                Save preferences
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader
            action={
              <Badge
                variant={calendarData?.connected ? 'success' : 'neutral'}
                size="sm"
                dot
              >
                {calendarData?.connected ? 'Connected' : 'Not connected'}
              </Badge>
            }
          >
            <CardTitle>Google Calendar</CardTitle>
            <CardDescription>
              Sends your approved sessions, assignment deadlines and examinations.
            </CardDescription>
          </CardHeader>

          <div className="space-y-3 px-5 py-4 text-sm">
            {!calendarData?.configured ? (
              <p className="rounded-md border border-line bg-canvas/60 px-3 py-2 text-xs text-muted">
                Google Calendar is not configured on this server. Add{' '}
                <code className="font-mono">GOOGLE_CLIENT_ID</code> and{' '}
                <code className="font-mono">GOOGLE_CLIENT_SECRET</code>, then restart the API.
                The integration cannot be used until then.
              </p>
            ) : (
              <p className="text-xs text-muted">
                {calendarData.connected
                  ? `${calendarData.syncedEvents} events already synced. Duplicates are skipped.`
                  : 'Connect your Google account to copy the plan into your calendar.'}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {!calendarData?.connected ? (
                <Button
                  variant="outline"
                  onClick={connect}
                  disabled={!calendarData?.configured}
                >
                  Connect Google Calendar
                </Button>
              ) : (
                <>
                  <Button onClick={sync} loading={busy === 'sync'} disabled={!data?.approved}>
                    Sync approved plan
                  </Button>
                  <Button variant="ghost" onClick={disconnect} loading={busy === 'disconnect'}>
                    Disconnect
                  </Button>
                </>
              )}
            </div>

            {!data?.approved && calendarData?.connected && (
              <p className="text-xs text-muted">
                Approve the plan first. Only approved sessions are synced.
              </p>
            )}

            {calendarData?.lastSyncedAt && (
              <p className="text-xs text-muted">
                Last synced {new Date(calendarData.lastSyncedAt).toLocaleString('en-GB')}
              </p>
            )}
          </div>
        </Card>
      </div>

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit study session"
        description={editTarget?.title}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button form="session-form" type="submit" loading={busy === 'session'}>
              Save session
            </Button>
          </>
        }
      >
        <form id="session-form" onSubmit={saveSession} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Start hour"
              value={String(editForm.start)}
              onChange={(event) => setEditForm({ ...editForm, start: event.target.value })}
              options={hours
                .filter((hour) => hour < 22)
                .map((hour) => ({ value: String(hour), label: `${hour}:00` }))}
            />
            <Select
              label="Length"
              value={String(editForm.minutes)}
              onChange={(event) => setEditForm({ ...editForm, minutes: event.target.value })}
              options={durations.map((minutes) => ({
                value: String(minutes),
                label: `${minutes} minutes`,
              }))}
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-navy-800">
            <input
              type="checkbox"
              checked={editForm.done}
              onChange={(event) => setEditForm({ ...editForm, done: event.target.checked })}
              className="h-4 w-4 rounded border-line text-brand-700 focus:ring-brand-500"
            />
            Mark this session as done
          </label>
        </form>
      </Modal>
    </div>
  );
}
