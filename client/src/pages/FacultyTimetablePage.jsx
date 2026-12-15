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
import { fetchFacultyTimetable } from '../api/features.api';
import { formatDate, formatShortDate } from '../lib/format';
import { cn } from '../lib/cn';
import {
  AttendanceIcon,
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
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
};

const minutesOf = (value = '') => {
  const [hours, minutes] = String(value).split(':').map(Number);
  return Number.isFinite(hours) && Number.isFinite(minutes) ? hours * 60 + minutes : 0;
};

const clockOf = (date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

/** Status of a class on a given day of the displayed week. */
const statusOf = (slot, nowMinutes, isTodayDate) => {
  if (slot.cancelled) return 'cancelled';
  if (!isTodayDate) return 'upcoming';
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

/** One class card in the weekly grid. Section and room come first. */
function ClassCard({ slot, status, onOpen, isNow = false, isNext = false }) {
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

      <span className="block truncate pl-1 text-[10.5px] text-navy-700">
        Section {slot.section} · Semester {slot.semester}
      </span>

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
      ) : isNext ? (
        <span className="pl-1">
          <Badge variant="brand" size="sm" dot>
            Next
          </Badge>
        </span>
      ) : status === 'completed' ? (
        <span className="pl-1 text-[10px] font-medium text-muted">Completed</span>
      ) : null}
    </button>
  );
}

/** The faculty member's own classes, taken from the shared student timetable. */
export default function FacultyTimetablePage() {
  const load = useCallback(() => fetchFacultyTimetable(), []);
  const { data, loading, error, reload } = useApi(load);

  const [now, setNow] = useState(() => new Date());
  const [view, setView] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 1024 ? 'day' : 'week'
  );
  const [selectedDay, setSelectedDay] = useState(() => {
    const day = new Date().getDay();
    return day === 0 ? 1 : day;
  });
  const [weekOffset, setWeekOffset] = useState(0);
  const [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState({
    q: '',
    day: '',
    section: '',
    semester: '',
    academicYear: '',
  });

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const board = data?.data;
  const meta = board?.meta;
  const periods = useMemo(() => board?.periods || [], [board]);
  const breaks = useMemo(() => board?.breaks || [], [board]);
  const classes = useMemo(() => board?.classes || [], [board]);

  const yearFilter = filters.academicYear || meta?.defaultAcademicYear || '';

  /** Filters other than day: summary cards and today's list use these. */
  const baseClasses = useMemo(() => {
    const term = filters.q.trim().toLowerCase();
    return classes.filter((slot) => {
      if (yearFilter && slot.academicYear !== yearFilter) return false;
      if (filters.section && slot.section !== filters.section) return false;
      if (filters.semester && String(slot.semester) !== String(filters.semester)) return false;
      if (
        term &&
        !slot.course.title.toLowerCase().includes(term) &&
        !slot.course.code.toLowerCase().includes(term)
      ) {
        return false;
      }
      return true;
    });
  }, [classes, filters.q, filters.section, filters.semester, yearFilter]);

  /** Classes shown in the grid and the day list, with the day filter applied. */
  const visibleClasses = useMemo(
    () => baseClasses.filter((slot) => !filters.day || slot.day === Number(filters.day)),
    [baseClasses, filters.day]
  );

  /** Classes inside the current section/semester/academic-year scope. */
  const scopeClasses = useMemo(
    () =>
      classes.filter(
        (slot) =>
          (!yearFilter || slot.academicYear === yearFilter) &&
          (!filters.section || slot.section === filters.section) &&
          (!filters.semester || String(slot.semester) === String(filters.semester))
      ),
    [classes, yearFilter, filters.section, filters.semester]
  );

  const yearOptions = useMemo(
    () =>
      [...new Set(classes.map((slot) => slot.academicYear).filter(Boolean))]
        .sort()
        .reverse()
        .map((value) => ({ value, label: value })),
    [classes]
  );

  const sectionOptions = useMemo(
    () =>
      [...new Set(scopeClasses.map((slot) => slot.section).filter(Boolean))]
        .sort()
        .map((value) => ({ value, label: `Section ${value}` })),
    [scopeClasses]
  );

  const semesterOptions = useMemo(
    () =>
      [...new Set(scopeClasses.map((slot) => slot.semester))]
        .sort((a, b) => a - b)
        .map((value) => ({ value: String(value), label: `Semester ${value}` })),
    [scopeClasses]
  );

  const filtersActive =
    Boolean(filters.q) || Boolean(filters.day) || Boolean(filters.section) || Boolean(filters.semester);

  const resetFilters = () =>
    setFilters({ q: '', day: '', section: '', semester: '', academicYear: '' });

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todayDay = now.getDay();
  const todayClasses = useMemo(
    () =>
      baseClasses
        .filter((slot) => slot.day === todayDay)
        .sort((a, b) => minutesOf(a.start) - minutesOf(b.start) || a.section.localeCompare(b.section)),
    [baseClasses, todayDay]
  );
  const activeToday = todayClasses.filter((slot) => !slot.cancelled);

  const currentSlots = activeToday.filter(
    (slot) => nowMinutes >= minutesOf(slot.start) && nowMinutes < minutesOf(slot.end)
  );

  const nextCandidates = activeToday
    .filter((slot) => minutesOf(slot.start) > nowMinutes)
    .sort((a, b) => minutesOf(a.start) - minutesOf(b.start));
  const nextSlot = nextCandidates[0] || null;
  const nextSlots = nextSlot
    ? nextCandidates.filter((slot) => slot.start === nextSlot.start)
    : [];
  const minutesLeft = nextSlot ? minutesOf(nextSlot.start) - nowMinutes : 0;
  const minutesRemaining = currentSlots.length
    ? Math.max(1, minutesOf(currentSlots[0].end) - nowMinutes)
    : 0;

  const classesToday = activeToday.length;
  const weeklyClasses = baseClasses.filter((slot) => !slot.cancelled).length;
  const freeToday = periods.filter(
    (period) => !activeToday.some((slot) => slot.period === period.index)
  ).length;

  const weekMonday = useMemo(() => {
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7) + weekOffset * 7);
    monday.setHours(0, 0, 0, 0);
    return monday;
  }, [now, weekOffset]);

  const dateOfDay = (day) => {
    const date = new Date(weekMonday);
    date.setDate(weekMonday.getDate() + day - 1);
    return date;
  };

  const isTodayDate = (day) => dateOfDay(day).toDateString() === now.toDateString();

  const weekSaturday = dateOfDay(6);
  const weekLabel = `${formatShortDate(weekMonday)} – ${formatDate(weekSaturday)}`;
  const weekRelation =
    weekOffset === 0
      ? 'This week'
      : weekOffset < 0
        ? `${Math.abs(weekOffset)} week${Math.abs(weekOffset) === 1 ? '' : 's'} earlier`
        : `${weekOffset} week${weekOffset === 1 ? '' : 's'} ahead`;

  const visibleDays = useMemo(
    () =>
      [1, 2, 3, 4, 5, 6]
        .filter((day) => !filters.day || day === Number(filters.day))
        .map((day) => ({
          day,
          label: DAY_LABELS[day],
          slots: visibleClasses
            .filter((slot) => slot.day === day)
            .sort(
              (a, b) =>
                minutesOf(a.start) - minutesOf(b.start) ||
                a.section.localeCompare(b.section) ||
                a.course.code.localeCompare(b.course.code)
            ),
        })),
    [visibleClasses, filters.day]
  );

  /** The day shown in the daily view follows the day filter when one is set. */
  const activeDay = filters.day ? Number(filters.day) : selectedDay;

  const selectedDaySlots = useMemo(
    () => visibleClasses.filter((slot) => slot.day === activeDay),
    [visibleClasses, activeDay]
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
      .filter((item) => !item.day || item.day === activeDay)
      .forEach((item, index) => {
        items.push({
          key: `break-${index}-${item.label}`,
          sort: minutesOf(item.start),
          kind: 'break',
          break: item,
        });
      });

    return items.sort((a, b) => a.sort - b.sort);
  }, [selectedDaySlots, breaks, activeDay]);

  const todayTimeline = useMemo(() => {
    const items = todayClasses.map((slot) => ({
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
  }, [todayClasses, breaks, todayDay]);

  // Marker sits in the visible list, so filters do not move it.
  const nowMarkerIndex = isTodayDate(activeDay)
    ? dayTimeline.findIndex((item) => item.sort > nowMinutes)
    : -1;

  const isNowSlot = (slot) =>
    isTodayDate(slot.day) &&
    !slot.cancelled &&
    nowMinutes >= minutesOf(slot.start) &&
    nowMinutes < minutesOf(slot.end);

  const isNextClass = (slot) =>
    isTodayDate(slot.day) && nextSlots.some((item) => item.id === slot.id) && !slot.cancelled;

  const weeklyFrequency = (slot) =>
    scopeClasses.filter(
      (item) =>
        item.course.code === slot.course.code &&
        item.section === slot.section &&
        !item.cancelled
    ).length;

  const printTimetable = () => {
    setView('week');
    setSelected(null);
    setTimeout(() => window.print(), 150);
  };

  const semesterChip = [...new Set(scopeClasses.map((slot) => slot.semester))]
    .sort((a, b) => a - b)
    .map((value) => `Semester ${value}`);
  const sectionChip = [...new Set(scopeClasses.map((slot) => slot.section))].sort();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Faculty · Timetable"
        title="My timetable"
        description="Your classes from the shared department timetable, for every section you teach."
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
            Academic year {yearFilter}
          </Badge>
          {semesterChip.map((label) => (
            <Badge key={label} variant="neutral" size="sm">
              {label}
            </Badge>
          ))}
          <Badge variant="neutral" size="sm">
            {meta.faculty.department}
            {sectionChip.length > 0 && ` · Section${sectionChip.length > 1 ? 's' : ''} ${sectionChip.join(', ')}`}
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

      {!loading && !error && board && classes.length === 0 && (
        <Card>
          <EmptyState
            icon={<CalendarDaysIcon />}
            title="No classes are assigned to you in the published timetable"
            description={`No published timetable entry names ${meta?.faculty?.name || 'you'} as the faculty member. Ask the department to check the timetable when it is published.`}
            action={
              <Button variant="outline" onClick={reload}>
                Check again
              </Button>
            }
          />
        </Card>
      )}

      {!loading && !error && board && classes.length > 0 && (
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
              label={currentSlots.length > 0 ? 'Current class' : 'Next class'}
              value={
                currentSlots.length > 0
                  ? currentSlots[0].course.code
                  : nextSlot
                    ? nextSlot.course.code
                    : '—'
              }
              hint={
                currentSlots.length > 0
                  ? `${currentSlots[0].course.title} · till ${currentSlots[0].end}`
                  : nextSlot
                    ? `${nextSlot.course.title} · ${nextSlot.start}`
                    : 'No classes left today'
              }
              icon={<ClockIcon size={16} />}
              tone={currentSlots.length > 0 ? 'brand' : nextSlot ? 'navy' : 'success'}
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
              {currentSlots.length > 0 ? (
                <>
                  <div className="min-w-0">
                    <p className="eyebrow">Happening now</p>
                    <p className="mt-1 font-display text-lg font-semibold leading-tight text-navy-900">
                      {currentSlots[0].course.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {currentSlots[0].course.code} · Section {currentSlots[0].section} · Room{' '}
                      {currentSlots[0].room}
                      {currentSlots.length > 1 &&
                        ` · +${currentSlots.length - 1} more class${currentSlots.length > 2 ? 'es' : ''} now`}
                    </p>
                    <p className="mt-2 text-sm font-medium text-brand-800">
                      This class runs for {minutesRemaining} more minute{minutesRemaining === 1 ? '' : 's'}.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-2xl font-semibold text-navy-900 tabular">
                      {currentSlots[0].start}
                    </p>
                    <p className="text-xs text-muted">to {currentSlots[0].end}</p>
                    <Badge variant="brand" size="sm" className="mt-1.5">
                      {KIND_LABEL[currentSlots[0].kind]}
                    </Badge>
                  </div>
                </>
              ) : nextSlot ? (
                <>
                  <div className="min-w-0">
                    <p className="eyebrow">Next class</p>
                    <p className="mt-1 font-display text-lg font-semibold leading-tight text-navy-900">
                      {nextSlot.course.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {nextSlot.course.code} · Section {nextSlot.section} · Room {nextSlot.room}
                      {nextSlots.length > 1 &&
                        ` · +${nextSlots.length - 1} more class${nextSlots.length > 2 ? 'es' : ''} at ${nextSlot.start}`}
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
              <CardDescription>
                Search by subject, then narrow by day, section, semester or academic year
              </CardDescription>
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
                label="Day"
                placeholder="All days"
                options={Object.entries(DAY_LABELS).map(([value, label]) => ({ value, label }))}
                value={filters.day}
                onChange={(event) => setFilters({ ...filters, day: event.target.value })}
                wrapperClassName="min-w-0"
              />
              <Select
                label="Section"
                placeholder="All sections"
                options={sectionOptions}
                value={filters.section}
                onChange={(event) => setFilters({ ...filters, section: event.target.value })}
                wrapperClassName="min-w-0"
              />
              <Select
                label="Semester"
                placeholder="All semesters"
                options={semesterOptions}
                value={filters.semester}
                onChange={(event) => setFilters({ ...filters, semester: event.target.value })}
                wrapperClassName="min-w-0"
              />
              <Select
                label="Academic year"
                options={yearOptions}
                value={yearFilter}
                onChange={(event) =>
                  setFilters({ ...filters, academicYear: event.target.value })
                }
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

          <Card className="no-print">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<ChevronLeftIcon size={15} />}
                  onClick={() => setWeekOffset((value) => value - 1)}
                >
                  Previous week
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  rightIcon={<ChevronRightIcon size={15} />}
                  onClick={() => setWeekOffset((value) => value + 1)}
                >
                  Next week
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setWeekOffset(0)}
                  disabled={weekOffset === 0}
                >
                  Go to this week
                </Button>
              </div>

              <div className="text-right">
                <p className="text-sm font-semibold text-navy-900 tabular">{weekLabel}</p>
                <p className="text-[11px] text-muted">{weekRelation}</p>
              </div>
            </div>
          </Card>

          {view === 'week' ? (
            <Card className="overflow-hidden">
              <CardHeader
                action={
                  <Badge variant="navy" size="sm">
                    {visibleClasses.filter((slot) => !slot.cancelled).length} classes a week
                  </Badge>
                }
              >
                <CardTitle>Weekly view</CardTitle>
                <CardDescription>
                  {weekLabel} · Monday to Saturday · select a class for details
                </CardDescription>
              </CardHeader>

              {visibleClasses.length === 0 ? (
                <EmptyState
                  icon={<CalendarDaysIcon />}
                  title="No classes match these filters"
                  description="Change the subject, day, section, semester or academic year filter to see your classes."
                  action={
                    <Button variant="outline" onClick={resetFilters}>
                      Reset filters
                    </Button>
                  }
                />
              ) : (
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
                          isTodayDate(day.day) && 'bg-brand-50'
                        )}
                      >
                        <p
                          className={cn(
                            'text-xs font-semibold',
                            isTodayDate(day.day) ? 'text-brand-800' : 'text-navy-900'
                          )}
                        >
                          {day.label}
                        </p>
                        <p className="text-[10px] text-muted tabular">
                          {formatShortDate(dateOfDay(day.day))}
                        </p>
                        {isTodayDate(day.day) && (
                          <span className="mt-1 inline-flex rounded-full bg-brand-700 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-paper">
                            Today
                          </span>
                        )}
                      </div>
                    ))}

                    {periods.map((period, periodIndex) => {
                      const gap = breaks.find(
                        (item) =>
                          item.start === period.end && item.end === periods[periodIndex + 1]?.start
                      );

                      return (
                        <Fragment key={`row-${period.index}`}>
                          <div className="border-b border-line bg-canvas/40 px-2 py-2.5 text-center">
                            <p className="text-[11px] font-semibold text-navy-800">P{period.index}</p>
                            <p className="text-[10px] text-muted tabular">{period.start}</p>
                            <p className="text-[10px] text-muted tabular">{period.end}</p>
                          </div>

                          {visibleDays.map((day) => {
                            const cellSlots = day.slots.filter(
                              (slot) => slot.period === period.index
                            );

                            return (
                              <div
                                key={`cell-${day.day}-${period.index}`}
                                className={cn(
                                  'border-b border-l border-line p-1.5',
                                  isTodayDate(day.day) && 'bg-brand-50/40'
                                )}
                              >
                                {cellSlots.length > 0 ? (
                                  <div className="flex h-full flex-col gap-1.5">
                                    {cellSlots.map((slot) => (
                                      <ClassCard
                                        key={slot.id}
                                        slot={slot}
                                        status={statusOf(slot, nowMinutes, isTodayDate(slot.day))}
                                        isNow={isNowSlot(slot)}
                                        isNext={isNextClass(slot)}
                                        onOpen={setSelected}
                                      />
                                    ))}
                                  </div>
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
              )}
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
                        onClick={() => {
                          setSelectedDay(day);
                          if (filters.day) setFilters({ ...filters, day: '' });
                        }}
                        className={cn(
                          'rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset transition-colors',
                          activeDay === day
                            ? 'bg-navy-800 text-paper ring-navy-800'
                            : 'bg-paper text-navy-700 ring-line hover:bg-canvas',
                          isTodayDate(day) && activeDay !== day && 'ring-brand-400'
                        )}
                      >
                        {DAY_LABELS[day].slice(0, 3)}
                      </button>
                    ))}
                  </div>
                }
              >
                <CardTitle>
                  {DAY_LABELS[activeDay]}
                  {isTodayDate(activeDay) && (
                    <span className="ml-2 align-middle text-[10px] font-semibold uppercase tracking-wide text-brand-700">
                      Today
                    </span>
                  )}
                </CardTitle>
                <CardDescription>
                  {formatDate(dateOfDay(activeDay))} · {selectedDaySlots.length}{' '}
                  {selectedDaySlots.length === 1 ? 'class' : 'classes'}
                </CardDescription>
              </CardHeader>

              {dayTimeline.length === 0 ? (
                <EmptyState
                  icon={<CalendarDaysIcon />}
                  title={`No classes on ${DAY_LABELS[activeDay]}`}
                  description="Nothing is scheduled for you on this day in the selected filters."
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
                    const status = statusOf(slot, nowMinutes, isTodayDate(slot.day));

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
                                {slot.course.code} · Section {slot.section} · Semester {slot.semester} ·
                                Room {slot.room}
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
                description="Nothing is scheduled for you today in the selected filters."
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
                            {slot.course.code} · Section {slot.section} · Room {slot.room}
                          </span>
                        </span>
                        <StatusBadge status={statusOf(slot, nowMinutes, true)} />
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
                </ul>
              </div>
            </div>

            <p className="border-t border-line px-5 py-3 text-xs text-muted">
              This page reads the same published timetables as the student timetable. When the
              department changes a class, it changes here too.
            </p>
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
              to="/attendance"
              className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
            >
              Open Attendance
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
                { label: 'Subject', value: selected.course.title },
                { label: 'Course code', value: selected.course.code },
                { label: 'Faculty', value: selected.faculty || 'Not listed' },
                {
                  label: 'Class date',
                  value: `${DAY_LABELS[selected.day]}, ${formatDate(dateOfDay(selected.day))}`,
                },
                { label: 'Class time', value: `${selected.start}–${selected.end}` },
                {
                  label: 'Duration',
                  value: `${minutesOf(selected.end) - minutesOf(selected.start)} minutes`,
                },
                { label: 'Section', value: `Section ${selected.section}` },
                { label: 'Semester', value: `Semester ${selected.semester}` },
                { label: 'Classroom', value: selected.room || 'Not listed' },
                { label: 'Academic year', value: selected.academicYear },
                { label: 'Department', value: selected.department },
                { label: 'Class type', value: KIND_LABEL[selected.kind] || selected.kind },
                { label: 'Credits', value: selected.course.credits },
                {
                  label: 'Classes each week',
                  value: `${weeklyFrequency(selected)} for this subject in Section ${selected.section}`,
                },
              ]
                .concat(
                  selected.publishedAt
                    ? [{ label: 'Timetable published', value: formatDate(selected.publishedAt) }]
                    : []
                )
                .map((row) => (
                  <div key={row.label}>
                    <dt className="eyebrow">{row.label}</dt>
                    <dd className="mt-0.5 text-sm text-navy-900">{row.value}</dd>
                  </div>
                ))}
            </dl>

            {selected.isSample && (
              <p className="rounded-md border border-line bg-canvas/50 px-4 py-3 text-xs text-muted">
                This class comes from the sample timetable published for Semester {selected.semester},
                Section {selected.section}.
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
