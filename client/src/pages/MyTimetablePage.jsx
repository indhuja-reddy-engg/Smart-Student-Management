import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Modal from '../components/ui/Modal';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { fetchMyTimetable } from '../api/features.api';
import { formatPercent, formatShortDate } from '../lib/format';
import { cn } from '../lib/cn';
import {
  AttendanceIcon,
  CalendarDaysIcon,
  ClockIcon,
  RefreshIcon,
} from '../components/icons';

const DAY_LABELS = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
};

const KIND_LABEL = { theory: 'Theory', lab: 'Lab', tutorial: 'Tutorial' };

/** Subject colours stay inside the ledger palette: teal, navy and sand. */
const kindPanel = {
  theory: 'border-brand-200 bg-brand-50/70',
  lab: 'border-navy-100 bg-navy-100/60',
  tutorial: 'border-amber-200 bg-amber-50/70',
};

const kindAccent = {
  theory: 'bg-brand-500',
  lab: 'bg-navy-500',
  tutorial: 'bg-amber-500',
};

const STATUS = {
  completed: { label: 'Completed', variant: 'neutral' },
  ongoing: { label: 'Ongoing', variant: 'brand' },
  upcoming: { label: 'Upcoming', variant: 'navy' },
  cancelled: { label: 'Cancelled', variant: 'danger' },
  break: { label: 'Break', variant: 'neutral' },
};

const minutesOf = (value = '') => {
  const [hours, minutes] = String(value).split(':').map(Number);
  return Number.isFinite(hours) && Number.isFinite(minutes) ? hours * 60 + minutes : 0;
};

const clockOf = (date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

const statusOf = (slot, nowMinutes) => {
  if (slot.cancelled) return 'cancelled';
  if (nowMinutes >= minutesOf(slot.end)) return 'completed';
  if (nowMinutes >= minutesOf(slot.start)) return 'ongoing';
  return 'upcoming';
};

function StatusBadge({ status, size = 'sm' }) {
  const entry = STATUS[status] || STATUS.upcoming;
  return (
    <Badge variant={entry.variant} size={size} dot>
      {entry.label}
    </Badge>
  );
}

/** One class card. Every field asks the same question: what, who, where, when. */
function SubjectCard({ slot, status, onOpen, isNow = false, isNext = false }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(slot)}
      className={cn(
        'relative flex h-full w-full flex-col gap-1 overflow-hidden rounded-lg border px-2.5 py-2 text-left',
        'shadow-none transition-shadow hover:shadow-card focus-visible:shadow-card',
        kindPanel[slot.kind] || kindPanel.theory,
        slot.cancelled && 'opacity-70',
        isNow && 'ring-2 ring-brand-500/50',
        isNext && 'ring-1 ring-brand-400'
      )}
    >
      <span
        aria-hidden="true"
        className={cn('absolute inset-y-0 left-0 w-1', kindAccent[slot.kind] || kindAccent.theory)}
      />

      <span className="block min-w-0 pl-1">
        <span className="block truncate text-[12px] font-semibold leading-tight text-navy-900">
          {slot.course.title}
        </span>
        <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
          {slot.course.code} · {KIND_LABEL[slot.kind] || 'Theory'}
        </span>
      </span>

      <span className="block truncate pl-1 text-[10.5px] text-navy-700">{slot.faculty}</span>

      <span className="mt-auto flex items-center justify-between gap-1 pl-1 text-[10px] text-muted tabular">
        <span>
          {slot.start}–{slot.end}
        </span>
        <span className="truncate">{slot.room}</span>
      </span>

      {slot.cancelled ? (
        <span className="pl-1">
          <StatusBadge status="cancelled" />
        </span>
      ) : isNow ? (
        <span className="pl-1">
          <StatusBadge status="ongoing" />
        </span>
      ) : null}

      {isNext && !slot.cancelled && (
        <span className="pl-1">
          <Badge variant="brand" size="sm" dot>
            Next
          </Badge>
        </span>
      )}

      {status === 'completed' && !slot.cancelled ? (
        <span className="pl-1 text-[10px] font-medium text-muted">Completed</span>
      ) : null}
    </button>
  );
}

/** The student's own weekly and daily timetable. */
export default function MyTimetablePage() {
  const load = useCallback(() => fetchMyTimetable(), []);
  const { data, loading, error, reload } = useApi(load);

  const [now, setNow] = useState(() => new Date());
  const [view, setView] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 1024 ? 'day' : 'week'
  );
  const [selectedDay, setSelectedDay] = useState(() => {
    const day = new Date().getDay();
    return day === 0 ? 1 : day;
  });
  const [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState({ q: '', faculty: '', room: '', kind: '', day: '' });

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const board = data?.data;
  const meta = board?.meta;
  const periods = useMemo(() => board?.periods || [], [board]);
  const breaks = useMemo(() => board?.breaks || [], [board]);
  const days = useMemo(() => board?.days || [], [board]);
  const allSlots = useMemo(() => days.flatMap((day) => day.slots), [days]);

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todayDay = now.getDay();
  const todaySlots = useMemo(
    () => days.find((day) => day.day === todayDay)?.slots || [],
    [days, todayDay]
  );

  const nextSlot =
    todaySlots
      .filter((slot) => !slot.cancelled && minutesOf(slot.start) > nowMinutes)
      .sort((a, b) => minutesOf(a.start) - minutesOf(b.start))[0] || null;

  const minutesLeft = nextSlot ? minutesOf(nextSlot.start) - nowMinutes : 0;
  const classesToday = todaySlots.filter((slot) => !slot.cancelled).length;
  const weeklyClasses = allSlots.filter((slot) => !slot.cancelled).length;
  const freeToday = periods.filter(
    (period) => !todaySlots.some((slot) => slot.period === period.index && !slot.cancelled)
  ).length;

  const matches = useCallback(
    (slot) => {
      const term = filters.q.trim().toLowerCase();
      if (
        term &&
        !slot.course.title.toLowerCase().includes(term) &&
        !slot.course.code.toLowerCase().includes(term)
      ) {
        return false;
      }
      if (filters.faculty && slot.faculty !== filters.faculty) return false;
      if (filters.room && slot.room !== filters.room) return false;
      if (filters.kind && slot.kind !== filters.kind) return false;
      if (filters.day && slot.day !== Number(filters.day)) return false;
      return true;
    },
    [filters]
  );

  const visibleDays = useMemo(
    () =>
      days
        .filter((day) => !filters.day || day.day === Number(filters.day))
        .map((day) => ({ ...day, slots: day.slots.filter(matches) })),
    [days, filters.day, matches]
  );

  const facultyOptions = useMemo(
    () =>
      [...new Set(allSlots.map((slot) => slot.faculty).filter(Boolean))]
        .sort()
        .map((value) => ({ value, label: value })),
    [allSlots]
  );

  const roomOptions = useMemo(
    () =>
      [...new Set(allSlots.map((slot) => slot.room).filter(Boolean))]
        .sort()
        .map((value) => ({ value, label: value })),
    [allSlots]
  );

  const kindOptions = useMemo(
    () =>
      [...new Set(allSlots.map((slot) => slot.kind))]
        .filter(Boolean)
        .map((value) => ({ value, label: KIND_LABEL[value] || value })),
    [allSlots]
  );

  const filtersActive = Object.values(filters).some(Boolean);
  const resetFilters = () => setFilters({ q: '', faculty: '', room: '', kind: '', day: '' });

  const weekMonday = useMemo(() => {
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    monday.setHours(0, 0, 0, 0);
    return monday;
  }, [now]);

  const dateOfDay = (day) => {
    const date = new Date(weekMonday);
    date.setDate(weekMonday.getDate() + day - 1);
    return date;
  };

  const selectedDaySlots = useMemo(
    () =>
      (days.find((day) => day.day === selectedDay)?.slots || [])
        .filter(matches)
        .sort((a, b) => minutesOf(a.start) - minutesOf(b.start)),
    [days, selectedDay, matches]
  );

  /** Classes and breaks in clock order, so the day reads like a real timetable. */
  const dayTimeline = useMemo(() => {
    const items = selectedDaySlots.map((slot) => ({
      key: `class-${slot.id}`,
      sort: minutesOf(slot.start),
      kind: 'class',
      slot,
    }));

    breaks
      .filter((item) => !item.day || item.day === selectedDay)
      .forEach((item, index) => {
        items.push({
          key: `break-${index}-${item.label}`,
          sort: minutesOf(item.start),
          kind: 'break',
          break: item,
        });
      });

    return items.sort((a, b) => a.sort - b.sort);
  }, [selectedDaySlots, breaks, selectedDay]);

  const todayTimeline = useMemo(() => {
    const items = todaySlots.map((slot) => ({
      key: `today-${slot.id}`,
      sort: minutesOf(slot.start),
      kind: 'class',
      slot,
    }));

    breaks
      .filter((item) => !item.day || item.day === todayDay)
      .forEach((item, index) => {
        items.push({
          key: `today-break-${index}-${item.label}`,
          sort: minutesOf(item.start),
          kind: 'break',
          break: item,
        });
      });

    return items.sort((a, b) => a.sort - b.sort);
  }, [todaySlots, breaks, todayDay]);

  // Marker sits in the visible list, so filters do not move it.
  const nowMarkerIndex =
    todayDay === selectedDay ? dayTimeline.findIndex((item) => item.sort > nowMinutes) : -1;

  const weeklyFrequency = (courseCode) =>
    allSlots.filter((slot) => slot.course.code === courseCode && !slot.cancelled).length;

  const printTimetable = () => {
    setView('week');
    setSelected(null);
    setTimeout(() => window.print(), 150);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Academic · Timetable"
        title="My timetable"
        description="Your weekly class schedule, all in one place."
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshIcon size={15} />}
              onClick={reload}
            >
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={printTimetable}>
              Print timetable
            </Button>
          </div>
        }
      />

      {meta && (
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="navy" size="sm">
            Academic year {meta.academicYear}
          </Badge>
          <Badge variant="neutral" size="sm">
            Semester {meta.semester}
          </Badge>
          <Badge variant="neutral" size="sm">
            {meta.department} · Section {meta.section}
          </Badge>
          {meta.isSample && (
            <Badge variant="warning" size="sm" dot>
              Sample timetable
            </Badge>
          )}
          {meta.publishedAt && (
            <span className="text-xs text-muted">
              Published {formatShortDate(meta.publishedAt)}
            </span>
          )}
        </div>
      )}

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

      {!loading && !error && board && days.length === 0 && (
        <Card>
          <EmptyState
            icon={<CalendarDaysIcon />}
            title="No timetable has been published for your class yet"
            description="Your department publishes the weekly timetable here. Use Refresh after it is published."
            action={
              <Button variant="outline" onClick={reload}>
                Check again
              </Button>
            }
          />
        </Card>
      )}

      {!loading && !error && days.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Classes today"
              value={classesToday}
              hint={todayDay === 0 ? 'Sunday · no classes' : DAY_LABELS[todayDay]}
              icon={<CalendarDaysIcon size={16} />}
              tone="brand"
            />
            <StatCard
              label="Next class"
              value={nextSlot ? nextSlot.course.code : '—'}
              hint={nextSlot ? `${nextSlot.course.title} · ${nextSlot.start}` : 'No classes left today'}
              icon={<ClockIcon size={16} />}
              tone={nextSlot ? 'navy' : 'success'}
            />
            <StatCard
              label="Weekly classes"
              value={weeklyClasses}
              hint="Monday to Saturday"
              icon={<AttendanceIcon size={16} />}
              tone="navy"
            />
            <StatCard
              label="Free periods"
              value={freeToday}
              hint={todayDay === 0 ? 'no teaching day' : 'today, periods without a class'}
              icon={<CalendarDaysIcon size={16} />}
              tone={freeToday > 0 ? 'success' : 'warning'}
            />
          </div>

          <Card className="border-brand-200 bg-brand-50/50">
            <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
              {nextSlot ? (
                <>
                  <div className="min-w-0">
                    <p className="eyebrow">Next class</p>
                    <p className="mt-1 font-display text-lg font-semibold leading-tight text-navy-900">
                      {nextSlot.course.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {nextSlot.course.code} · {nextSlot.faculty} · Room {nextSlot.room}
                    </p>
                    <p className="mt-2 text-sm font-medium text-brand-800">
                      {minutesLeft <= 1
                        ? 'Your next class starts in less than a minute.'
                        : `Your next class starts in ${minutesLeft} minutes.`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-2xl font-semibold text-navy-900 tabular">
                      {nextSlot.start}
                    </p>
                    <p className="text-xs text-muted">to {nextSlot.end}</p>
                    <Badge variant="brand" size="sm" className="mt-1.5">
                      {KIND_LABEL[nextSlot.kind]}
                    </Badge>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-100 text-brand-700">
                    <AttendanceIcon size={18} />
                  </span>
                  <div>
                    <p className="eyebrow">Today</p>
                    <p className="mt-1 text-sm font-medium text-navy-900">
                      {classesToday > 0
                        ? 'You have completed all your classes for today!'
                        : 'No classes are scheduled for today.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </Card>

          <Card className="no-print">
            <CardHeader
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  disabled={!filtersActive}
                >
                  Reset filters
                </Button>
              }
            >
              <CardTitle>Find a class</CardTitle>
              <CardDescription>Search by subject, then narrow by faculty, room or day</CardDescription>
            </CardHeader>

            <div className="grid gap-3 px-5 py-4 sm:grid-cols-2 xl:grid-cols-5">
              <Input
                label="Subject or code"
                placeholder="e.g. CS303 or Database"
                value={filters.q}
                onChange={(event) => setFilters({ ...filters, q: event.target.value })}
                wrapperClassName="min-w-0"
              />
              <Select
                label="Faculty"
                placeholder="All faculty"
                options={facultyOptions}
                value={filters.faculty}
                onChange={(event) => setFilters({ ...filters, faculty: event.target.value })}
                wrapperClassName="min-w-0"
              />
              <Select
                label="Classroom"
                placeholder="All rooms"
                options={roomOptions}
                value={filters.room}
                onChange={(event) => setFilters({ ...filters, room: event.target.value })}
                wrapperClassName="min-w-0"
              />
              <Select
                label="Class type"
                placeholder="All types"
                options={kindOptions}
                value={filters.kind}
                onChange={(event) => setFilters({ ...filters, kind: event.target.value })}
                wrapperClassName="min-w-0"
              />
              <Select
                label="Day"
                placeholder="All days"
                options={Object.entries(DAY_LABELS).map(([value, label]) => ({ value, label }))}
                value={filters.day}
                onChange={(event) => setFilters({ ...filters, day: event.target.value })}
                wrapperClassName="min-w-0"
              />
            </div>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="inline-flex rounded-full bg-paper p-1 ring-1 ring-line">
              {[
                { key: 'week', label: 'Weekly view' },
                { key: 'day', label: 'Daily view' },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setView(item.key)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                    view === item.key
                      ? 'bg-navy-800 text-paper'
                      : 'text-navy-700 hover:bg-canvas'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <p className="text-xs text-muted">
              {todayDay >= 1 && todayDay <= 6
                ? `Today is ${DAY_LABELS[todayDay]} · ${clockOf(now)}`
                : `Sunday · ${clockOf(now)}`}
            </p>
          </div>

          {view === 'week' ? (
            <Card className="overflow-hidden">
              <CardHeader
                action={
                  <Badge variant="navy" size="sm">
                    {weeklyClasses} classes a week
                  </Badge>
                }
              >
                <CardTitle>Weekly view</CardTitle>
                <CardDescription>
                  Monday to Saturday · select a class for details
                </CardDescription>
              </CardHeader>

              <div className="overflow-x-auto">
                <div
                  className="grid min-w-[1040px]"
                  style={{
                    gridTemplateColumns: `88px repeat(${Math.max(visibleDays.length, 1)}, minmax(160px, 1fr))`,
                  }}
                >
                  <div className="border-b border-line bg-canvas/60 px-2 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Time
                  </div>

                  {visibleDays.map((day) => (
                    <div
                      key={`head-${day.day}`}
                      className={cn(
                        'border-b border-l border-line px-2 py-2.5 text-center',
                        day.day === todayDay && 'bg-brand-50'
                      )}
                    >
                      <p
                        className={cn(
                          'text-xs font-semibold',
                          day.day === todayDay ? 'text-brand-800' : 'text-navy-900'
                        )}
                      >
                        {day.label}
                      </p>
                      <p className="text-[10px] text-muted tabular">
                        {formatShortDate(dateOfDay(day.day))}
                      </p>
                      {day.day === todayDay && (
                        <span className="mt-1 inline-flex rounded-full bg-brand-700 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-paper">
                          Today
                        </span>
                      )}
                    </div>
                  ))}

                  {periods.map((period, periodIndex) => {
                    const gap = breaks.find(
                      (item) => item.start === period.end && item.end === periods[periodIndex + 1]?.start
                    );

                    return (
                      <Fragment key={`row-${period.index}`}>
                        <div className="border-b border-line bg-canvas/40 px-2 py-2.5 text-center">
                          <p className="text-[11px] font-semibold text-navy-800">P{period.index}</p>
                          <p className="text-[10px] text-muted tabular">{period.start}</p>
                          <p className="text-[10px] text-muted tabular">{period.end}</p>
                        </div>

                        {visibleDays.map((day) => {
                          const slot = day.slots.find((item) => item.period === period.index);
                          const isNow =
                            day.day === todayDay &&
                            slot &&
                            nowMinutes >= minutesOf(slot.start) &&
                            nowMinutes < minutesOf(slot.end);

                          return (
                            <div
                              key={`cell-${day.day}-${period.index}`}
                              className={cn(
                                'border-b border-l border-line p-1.5',
                                day.day === todayDay && 'bg-brand-50/40'
                              )}
                            >
                              {slot ? (
                                <SubjectCard
                                  slot={slot}
                                  status={statusOf(slot, nowMinutes)}
                                  isNow={Boolean(isNow)}
                                  isNext={Boolean(nextSlot) && slot.id === nextSlot.id}
                                  onOpen={setSelected}
                                />
                              ) : (
                                <div className="grid h-full min-h-[64px] place-items-center rounded-lg border border-dashed border-line/80 text-[10px] uppercase tracking-[0.1em] text-muted">
                                  Free
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {gap && (
                          <div
                            className="border-b border-line bg-navy-100/40 px-3 py-1 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-navy-700"
                            style={{ gridColumn: '1 / -1' }}
                          >
                            {gap.label} · {gap.start}–{gap.end}
                          </div>
                        )}
                      </Fragment>
                    );
                  })}
                </div>
              </div>
            </Card>
          ) : (
            <Card>
              <CardHeader
                action={
                  <div className="flex flex-wrap gap-1.5 no-print">
                    {[1, 2, 3, 4, 5, 6].map((day) => (
                      <button
                        key={`pick-${day}`}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        className={cn(
                          'rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset transition-colors',
                          selectedDay === day
                            ? 'bg-navy-800 text-paper ring-navy-800'
                            : 'bg-paper text-navy-700 ring-line hover:bg-canvas',
                          day === todayDay && selectedDay !== day && 'ring-brand-400'
                        )}
                      >
                        {DAY_LABELS[day].slice(0, 3)}
                      </button>
                    ))}
                  </div>
                }
              >
                <CardTitle>{DAY_LABELS[selectedDay]}</CardTitle>
                <CardDescription>
                  {formatShortDate(dateOfDay(selectedDay))} · {selectedDaySlots.length} classes
                </CardDescription>
              </CardHeader>

              {dayTimeline.length === 0 ? (
                <EmptyState
                  icon={<CalendarDaysIcon />}
                  title={`No classes on ${DAY_LABELS[selectedDay]}`}
                  description="Enjoy the free day. Nothing is scheduled for your section."
                />
              ) : (
                <ul className="divide-y divide-line/80">
                  {dayTimeline.map((item, index) => {
                    if (item.kind === 'break') {
                      return (
                        <li
                          key={item.key}
                          className="flex items-center gap-3 bg-navy-100/30 px-5 py-2"
                        >
                          <span className="w-24 shrink-0 text-[11px] text-muted tabular">
                            {item.break.start}–{item.break.end}
                          </span>
                          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-navy-700">
                            {item.break.label}
                          </span>
                        </li>
                      );
                    }

                    const slot = item.slot;
                    const status = statusOf(slot, nowMinutes);

                    return (
                      <Fragment key={item.key}>
                        {index === nowMarkerIndex && (
                          <li className="flex items-center gap-3 px-5 py-1.5">
                            <span className="w-24 shrink-0 text-[10px] font-semibold text-brand-800 tabular">
                              Now {clockOf(now)}
                            </span>
                            <span className="h-px flex-1 bg-brand-400" />
                          </li>
                        )}
                        <li>
                          <button
                            type="button"
                            onClick={() => setSelected(slot)}
                            className="flex w-full items-start gap-3 px-5 py-3 text-left transition-colors hover:bg-canvas/45"
                          >
                            <span className="w-24 shrink-0">
                              <span className="block text-sm font-semibold text-navy-900 tabular">
                                {slot.start}
                              </span>
                              <span className="block text-[11px] text-muted tabular">{slot.end}</span>
                            </span>
                            <span
                              aria-hidden="true"
                              className={cn(
                                'mt-1 h-9 w-1 shrink-0 rounded-full',
                                kindAccent[slot.kind] || kindAccent.theory
                              )}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-navy-900">
                                {slot.course.title}
                              </span>
                              <span className="block text-xs text-muted">
                                {slot.course.code} · {slot.faculty} · Room {slot.room}
                              </span>
                              {slot.note && (
                                <span className="mt-0.5 block text-[11px] text-rose-700">
                                  {slot.note}
                                </span>
                              )}
                            </span>
                            <span className="flex shrink-0 flex-col items-end gap-1">
                              <StatusBadge status={status} />
                              <span className="text-[10px] uppercase tracking-wide text-muted">
                                {KIND_LABEL[slot.kind]}
                              </span>
                            </span>
                          </button>
                        </li>
                      </Fragment>
                    );
                  })}
                </ul>
              )}
            </Card>
          )}

          <Card>
            <CardHeader
              action={
                <Badge variant="neutral" size="sm">
                  {todayDay >= 1 && todayDay <= 6 ? DAY_LABELS[todayDay] : 'Sunday'}
                </Badge>
              }
            >
              <CardTitle>Today&rsquo;s schedule</CardTitle>
              <CardDescription>Classes, breaks and the current status of each one</CardDescription>
            </CardHeader>

            {todayDay < 1 || todayDay > 6 ? (
              <EmptyState
                icon={<CalendarDaysIcon />}
                title="It is Sunday"
                description="No classes run on Sunday. Your week starts on Monday."
              />
            ) : todayTimeline.length === 0 ? (
              <EmptyState
                icon={<CalendarDaysIcon />}
                title="No classes today"
                description="Nothing is scheduled for your section today."
              />
            ) : (
              <ul className="divide-y divide-line/80">
                {todayTimeline.map((item) => {
                  if (item.kind === 'break') {
                    return (
                      <li
                        key={item.key}
                        className="flex items-center gap-3 bg-navy-100/30 px-5 py-2"
                      >
                        <span className="w-24 shrink-0 text-[11px] text-muted tabular">
                          {item.break.start}–{item.break.end}
                        </span>
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-navy-700">
                          {item.break.label}
                        </span>
                      </li>
                    );
                  }

                  const slot = item.slot;
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => setSelected(slot)}
                        className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-canvas/45"
                      >
                        <span className="w-24 shrink-0 text-sm font-semibold text-navy-900 tabular">
                          {slot.start}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-navy-900">
                            {slot.course.title}
                          </span>
                          <span className="block text-xs text-muted">
                            {slot.course.code} · {slot.faculty} · Room {slot.room}
                          </span>
                        </span>
                        <StatusBadge status={statusOf(slot, nowMinutes)} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Legend</CardTitle>
              <CardDescription>Colours mark the class type; badges mark the status</CardDescription>
            </CardHeader>

            <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
              <div>
                <p className="eyebrow">Class type</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(KIND_LABEL).map(([key, label]) => (
                    <li
                      key={key}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs text-navy-800',
                        kindPanel[key]
                      )}
                    >
                      <span className={cn('h-2.5 w-2.5 rounded-full', kindAccent[key])} />
                      {label}
                    </li>
                  ))}
                  <li className="inline-flex items-center gap-2 rounded-lg border border-dashed border-line px-2.5 py-1 text-xs text-muted">
                    Free period
                  </li>
                </ul>
              </div>

              <div>
                <p className="eyebrow">Status</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  <li>
                    <StatusBadge status="completed" size="md" />
                  </li>
                  <li>
                    <StatusBadge status="ongoing" size="md" />
                  </li>
                  <li>
                    <StatusBadge status="upcoming" size="md" />
                  </li>
                  <li>
                    <StatusBadge status="cancelled" size="md" />
                  </li>
                  <li>
                    <StatusBadge status="break" size="md" />
                  </li>
                </ul>
              </div>
            </div>

            {meta?.isSample && (
              <p className="border-t border-line px-5 py-3 text-xs text-muted">
                This timetable is sample data for your section. When the department publishes the
                official timetable, Refresh shows it here.
              </p>
            )}
          </Card>
        </>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? selected.course.title : ''}
        description={
          selected
            ? `${selected.course.code} · ${KIND_LABEL[selected.kind]} · ${DAY_LABELS[selected.day]}`
            : ''
        }
        footer={
          <>
            <Link
              to="/portal/attendance"
              className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
            >
              Open My attendance
            </Link>
            <Button variant="ghost" onClick={() => setSelected(null)}>
              Close
            </Button>
          </>
        }
      >
        {selected && (
          <div className="space-y-5">
            {selected.cancelled && (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                {selected.note || 'This class is cancelled.'}
              </p>
            )}

            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {[
                { label: 'Faculty', value: selected.faculty || 'Not listed' },
                { label: 'Classroom', value: selected.room || 'Not listed' },
                { label: 'Day', value: DAY_LABELS[selected.day] },
                { label: 'Time', value: `${selected.start}–${selected.end}` },
                {
                  label: 'Duration',
                  value: `${minutesOf(selected.end) - minutesOf(selected.start)} minutes`,
                },
                { label: 'Class type', value: KIND_LABEL[selected.kind] },
                { label: 'Credits', value: selected.course.credits },
                {
                  label: 'Classes each week',
                  value: `${weeklyFrequency(selected.course.code)} for this subject`,
                },
              ].map((row) => (
                <div key={row.label}>
                  <dt className="eyebrow">{row.label}</dt>
                  <dd className="mt-0.5 text-sm text-navy-900">{row.value}</dd>
                </div>
              ))}
            </dl>

            <div className="rounded-md border border-line bg-canvas/50 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="eyebrow">Attendance in this subject</p>
                <Badge
                  variant={
                    selected.attendance.pct < (meta?.attendanceTarget || 75) ? 'danger' : 'success'
                  }
                  size="sm"
                  dot
                >
                  {formatPercent(selected.attendance.pct)}
                </Badge>
              </div>

              <p className="mt-1 text-sm text-navy-900">
                {selected.attendance.attended} of {selected.attendance.total} classes attended
              </p>

              {selected.attendance.total > 0 &&
                selected.attendance.pct < (meta?.attendanceTarget || 75) && (
                  <p className="mt-1 text-xs text-rose-800">
                    Below the {meta?.attendanceTarget || 75}% requirement for this subject.
                  </p>
                )}

              {selected.attendance.total === 0 && (
                <p className="mt-1 text-xs text-muted">
                  No attendance has been recorded for this subject yet.
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
