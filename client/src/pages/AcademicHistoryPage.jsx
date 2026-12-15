import { useCallback, useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import ProgressBar from '../components/ui/ProgressBar';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr, TableEmpty } from '../components/ui/Table';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import SemesterSgpaChart from '../components/charts/SemesterSgpaChart';
import CgpaProgressionChart from '../components/charts/CgpaProgressionChart';
import SubjectPerformanceChart from '../components/charts/SubjectPerformanceChart';
import useApi from '../hooks/useApi';
import { useToast } from '../context/toastStore';
import { downloadAcademicHistoryPdf, fetchMyAcademicHistory } from '../api/features.api';
import { formatDate, formatPercent } from '../lib/format';
import { cn } from '../lib/cn';
import {
  DownloadIcon,
  GraduationIcon,
  RefreshIcon,
  TrendIcon,
  WarningIcon,
  CheckIcon,
} from '../components/icons';

const RESULT = {
  pass: { label: 'Passed', variant: 'success' },
  fail: { label: 'Backlog', variant: 'danger' },
  'in progress': { label: 'In progress', variant: 'navy' },
};

function ResultBadge({ result }) {
  const entry = RESULT[result] || RESULT['in progress'];
  return (
    <Badge variant={entry.variant} size="sm" dot>
      {entry.label}
    </Badge>
  );
}

const subjectPercent = (subject) =>
  subject.total !== null && subject.maxTotal
    ? Math.round((subject.total / subject.maxTotal) * 100)
    : null;

/** The student's own semester results, CGPA and backlog record. */
export default function AcademicHistoryPage() {
  const load = useCallback(() => fetchMyAcademicHistory(), []);
  const { data, loading, error, reload } = useApi(load);
  const { success, error: toastError } = useToast();

  const [yearFilter, setYearFilter] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('');
  const [query, setQuery] = useState('');
  const [downloading, setDownloading] = useState(false);

  const board = data?.data;
  const student = board?.student;
  const meta = board?.meta;
  const semesters = useMemo(() => board?.semesters || [], [board]);

  const yearOptions = useMemo(
    () =>
      [...new Set(semesters.map((semester) => semester.academicYear))]
        .sort()
        .map((value) => ({ value, label: value })),
    [semesters]
  );

  const visibleSemesters = useMemo(
    () => semesters.filter((semester) => !yearFilter || semester.academicYear === yearFilter),
    [semesters, yearFilter]
  );

  const activeSemester = useMemo(() => {
    if (visibleSemesters.length === 0) return null;
    const chosen = visibleSemesters.find(
      (semester) => String(semester.semester) === String(semesterFilter)
    );
    return chosen || visibleSemesters[visibleSemesters.length - 1];
  }, [visibleSemesters, semesterFilter]);

  const subjectRows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (activeSemester?.subjects || []).filter(
      (subject) =>
        !term ||
        subject.title.toLowerCase().includes(term) ||
        subject.code.toLowerCase().includes(term)
    );
  }, [activeSemester, query]);

  const sgpaData = useMemo(
    () =>
      semesters
        .filter((semester) => semester.sgpa !== null)
        .map((semester) => ({
          label: `Sem ${semester.semester}`,
          sgpa: semester.sgpa,
          credits: semester.creditsTotal,
        })),
    [semesters]
  );

  const cgpaData = useMemo(
    () =>
      (board?.progression || []).map((point) => ({
        label: `Sem ${point.semester}`,
        cgpa: point.cgpa,
      })),
    [board]
  );

  const subjectChartData = useMemo(
    () =>
      (activeSemester?.subjects || [])
        .filter((subject) => subjectPercent(subject) !== null)
        .map((subject) => ({
          code: subject.code,
          title: subject.title,
          pct: subjectPercent(subject),
        })),
    [activeSemester]
  );

  const downloadPdf = async () => {
    setDownloading(true);
    try {
      await downloadAcademicHistoryPdf();
      success('Academic record downloaded.');
    } catch (downloadError) {
      toastError(downloadError.message);
    } finally {
      setDownloading(false);
    }
  };

  const filtersActive = Boolean(yearFilter || semesterFilter || query);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Academic · Records"
        title="Academic history"
        description="Your semester results, CGPA and credits, taken from the stored academic records."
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
            <Button
              variant="outline"
              size="sm"
              leftIcon={<DownloadIcon size={15} />}
              onClick={downloadPdf}
              loading={downloading}
              disabled={!board || semesters.length === 0}
            >
              Download PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              disabled={!board || semesters.length === 0}
            >
              Print
            </Button>
          </div>
        }
      />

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

      {!loading && !error && board && semesters.length === 0 && (
        <Card>
          <EmptyState
            icon={<GraduationIcon />}
            title="No academic records are available yet"
            description="Your semester results appear here after the department publishes them."
            action={
              <Button variant="outline" onClick={reload}>
                Check again
              </Button>
            }
          />
        </Card>
      )}

      {!loading && !error && board && semesters.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="navy" size="sm">
              {student.academicYear || meta.currentAcademicYear}
            </Badge>
            <Badge variant="neutral" size="sm">
              Semester {meta.currentSemester}
            </Badge>
            <Badge variant="neutral" size="sm">
              {student.department}
            </Badge>
            {meta.isSample && (
              <Badge variant="warning" size="sm" dot>
                Sample records
              </Badge>
            )}
            <span className="text-xs text-muted">
              {meta.semestersCompleted} published semester{meta.semestersCompleted === 1 ? '' : 's'}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Overall CGPA"
              value={meta.cgpa === null ? '—' : meta.cgpa.toFixed(2)}
              hint="10-point scale"
              icon={<GraduationIcon size={16} />}
              tone="brand"
            />
            <StatCard
              label="Credits earned"
              value={meta.creditsEarned}
              hint={`of ${meta.creditsTotal} attempted`}
              icon={<CheckIcon size={16} />}
              tone="navy"
            />
            <StatCard
              label="Semesters completed"
              value={meta.semestersCompleted}
              hint={`current semester ${meta.currentSemester}`}
              icon={<TrendIcon size={16} />}
              tone="navy"
            />
            <StatCard
              label="Active backlogs"
              value={meta.activeBacklogs}
              hint={`${meta.clearedBacklogs} cleared`}
              icon={<WarningIcon size={16} />}
              tone={meta.activeBacklogs > 0 ? 'danger' : 'success'}
            />
          </div>

          <Card>
            <CardHeader
              action={
                <Badge variant="brand" size="sm">
                  {formatPercent(meta.progressPct)} credits
                </Badge>
              }
            >
              <CardTitle>Academic overview</CardTitle>
              <CardDescription>Your identity and progress on the record</CardDescription>
            </CardHeader>

            <div className="grid gap-6 px-5 py-5 lg:grid-cols-[1.4fr_1fr]">
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {[
                  { label: 'Student name', value: student.name },
                  { label: 'Student ID', value: student.rollNumber },
                  { label: 'Programme', value: student.program },
                  { label: 'Department', value: student.department },
                  { label: 'Academic year', value: student.academicYear || meta.currentAcademicYear },
                  { label: 'Current semester', value: `Semester ${student.semester}` },
                  { label: 'Section', value: student.section || '—' },
                  { label: 'Batch', value: student.batch || '—' },
                ].map((row) => (
                  <div key={row.label}>
                    <dt className="eyebrow">{row.label}</dt>
                    <dd className="mt-0.5 text-sm font-medium text-navy-900">{row.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="rounded-lg border border-line bg-canvas/50 px-4 py-4">
                <p className="eyebrow">Academic progress</p>
                <p className="mt-1 font-display text-3xl font-semibold leading-none text-navy-900 tabular">
                  {meta.cgpa === null ? '—' : meta.cgpa.toFixed(2)}
                  <span className="ml-1 text-sm font-medium text-muted">CGPA</span>
                </p>
                <div className="mt-3">
                  <ProgressBar value={meta.progressPct} tone="brand" />
                  <div className="mt-1 flex items-center justify-between text-xs text-muted">
                    <span>
                      {meta.creditsEarned} of {meta.creditsTotal} credits
                    </span>
                    <span className="tabular">{formatPercent(meta.progressPct)}</span>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted">
                  Progress is the credits earned against the credits recorded so far.
                </p>
              </div>
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Semester-wise SGPA</CardTitle>
                <CardDescription>Completed semesters only</CardDescription>
              </CardHeader>
              <div className="h-64 min-w-0 overflow-hidden px-3 py-4">
                {sgpaData.length === 0 ? (
                  <p className="px-2 py-8 text-center text-sm text-muted">
                    No semester result has been published yet.
                  </p>
                ) : (
                  <SemesterSgpaChart data={sgpaData} />
                )}
              </div>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>CGPA progression</CardTitle>
                <CardDescription>Running CGPA after each semester</CardDescription>
              </CardHeader>
              <div className="h-64 min-w-0 overflow-hidden px-3 py-4">
                {cgpaData.length === 0 ? (
                  <p className="px-2 py-8 text-center text-sm text-muted">
                    The CGPA chart needs at least one published semester.
                  </p>
                ) : (
                  <CgpaProgressionChart data={cgpaData} />
                )}
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setYearFilter('');
                    setSemesterFilter('');
                    setQuery('');
                  }}
                  disabled={!filtersActive}
                >
                  Reset filters
                </Button>
              }
            >
              <CardTitle>Find a result</CardTitle>
              <CardDescription>Filter by academic year, then pick a semester</CardDescription>
            </CardHeader>

            <div className="grid gap-3 px-5 py-4 sm:grid-cols-2 xl:grid-cols-3">
              <Select
                label="Academic year"
                placeholder="All academic years"
                options={yearOptions}
                value={yearFilter}
                onChange={(event) => {
                  setYearFilter(event.target.value);
                  setSemesterFilter('');
                }}
              />
              <Select
                label="Semester"
                placeholder="Latest semester"
                options={visibleSemesters.map((semester) => ({
                  value: String(semester.semester),
                  label: `Semester ${semester.semester} · ${semester.academicYear}`,
                }))}
                value={semesterFilter}
                onChange={(event) => setSemesterFilter(event.target.value)}
              />
              <Input
                label="Search subjects"
                placeholder="e.g. CS303 or Database"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>

            <Table>
              <THead>
                <Tr>
                  <Th>Semester</Th>
                  <Th>Academic year</Th>
                  <Th align="center">SGPA</Th>
                  <Th align="center">Credits</Th>
                  <Th>Result</Th>
                  <Th align="right">Details</Th>
                </Tr>
              </THead>
              <TBody>
                {visibleSemesters.length === 0 && (
                  <TableEmpty colSpan={6}>No semester matches this academic year.</TableEmpty>
                )}
                {visibleSemesters.map((semester) => (
                  <Tr
                    key={semester.id}
                    className={cn(
                      activeSemester?.semester === semester.semester && 'bg-brand-50/50'
                    )}
                  >
                    <Td>
                      <span className="font-medium text-navy-900">
                        Semester {semester.semester}
                      </span>
                    </Td>
                    <Td className="text-muted">{semester.academicYear}</Td>
                    <Td align="center" className="tabular">
                      {semester.sgpa === null ? '—' : semester.sgpa.toFixed(2)}
                    </Td>
                    <Td align="center" className="tabular">
                      {semester.creditsEarned} / {semester.creditsTotal}
                    </Td>
                    <Td>
                      <ResultBadge result={semester.result} />
                    </Td>
                    <Td align="right">
                      <Button
                        variant={
                          activeSemester?.semester === semester.semester ? 'soft' : 'ghost'
                        }
                        size="sm"
                        onClick={() => setSemesterFilter(String(semester.semester))}
                      >
                        {activeSemester?.semester === semester.semester ? 'Viewing' : 'View'}
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </Card>

          {activeSemester && (
            <Card>
              <CardHeader
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="navy" size="sm">
                      SGPA {activeSemester.sgpa === null ? '—' : activeSemester.sgpa.toFixed(2)}
                    </Badge>
                    <Badge variant="neutral" size="sm">
                      {activeSemester.creditsEarned} / {activeSemester.creditsTotal} credits
                    </Badge>
                    <ResultBadge result={activeSemester.result} />
                  </div>
                }
              >
                <CardTitle>Semester {activeSemester.semester} results</CardTitle>
                <CardDescription>
                  {activeSemester.academicYear}
                  {activeSemester.publishedAt
                    ? ` · published ${formatDate(activeSemester.publishedAt)}`
                    : ' · result not published yet'}
                </CardDescription>
              </CardHeader>

              <Table>
                <THead>
                  <Tr>
                    <Th>Subject</Th>
                    <Th align="center">Internal</Th>
                    <Th align="center">External</Th>
                    <Th align="center">Total</Th>
                    <Th align="center">Grade</Th>
                    <Th align="center">Credits</Th>
                    <Th align="center">Status</Th>
                  </Tr>
                </THead>
                <TBody>
                  {subjectRows.length === 0 && (
                    <TableEmpty colSpan={7}>No subject matches this search.</TableEmpty>
                  )}
                  {subjectRows.map((subject) => (
                    <Tr key={subject.code}>
                      <Td>
                        <p className="font-medium text-navy-900">{subject.title}</p>
                        <p className="text-xs text-muted">
                          {subject.code}
                          {subject.wasBacklog && subject.cleared && (
                            <span className="ml-2 text-brand-700">
                              backlog cleared in semester {subject.clearedIn}
                            </span>
                          )}
                          {subject.wasBacklog && !subject.cleared && (
                            <span className="ml-2 text-rose-700">backlog · attempt {subject.attempts}</span>
                          )}
                        </p>
                      </Td>
                      <Td align="center" className="tabular text-muted">
                        {subject.internal === null
                          ? '—'
                          : `${subject.internal} / ${subject.internalMax}`}
                      </Td>
                      <Td align="center" className="tabular text-muted">
                        {subject.external === null
                          ? '—'
                          : `${subject.external} / ${subject.externalMax}`}
                      </Td>
                      <Td align="center" className="tabular font-medium text-navy-900">
                        {subject.total === null ? '—' : subject.total}
                      </Td>
                      <Td align="center">
                        {subject.grade ? (
                          <Badge variant={subject.status === 'pass' ? 'brand' : 'danger'} size="sm">
                            {subject.grade}
                          </Badge>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </Td>
                      <Td align="center" className="tabular">
                        {subject.credits}
                      </Td>
                      <Td align="center">
                        <Badge
                          variant={
                            subject.status === 'pass'
                              ? 'success'
                              : subject.status === 'fail'
                                ? 'danger'
                                : 'neutral'
                          }
                          size="sm"
                        >
                          {subject.status === 'pass'
                            ? 'Pass'
                            : subject.status === 'fail'
                              ? 'Fail'
                              : 'In progress'}
                        </Badge>
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>

              {activeSemester.result === 'in progress' && (
                <p className="border-t border-line px-5 py-3 text-xs text-muted">
                  Internal marks come from the mark register. External marks, grade and SGPA are
                  added after the semester examination.
                </p>
              )}
            </Card>
          )}

          {subjectChartData.length > 0 && (
            <Card>
              <CardHeader
                action={
                  <Badge variant="neutral" size="sm">
                    Semester {activeSemester.semester}
                  </Badge>
                }
              >
                <CardTitle>Subject-wise performance</CardTitle>
                <CardDescription>Total marks as a share of the maximum for each subject</CardDescription>
              </CardHeader>
              <div className="h-72 min-w-0 overflow-hidden px-3 py-4">
                <SubjectPerformanceChart data={subjectChartData} />
              </div>
            </Card>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader
                action={
                  <Badge
                    variant={meta.activeBacklogs > 0 ? 'danger' : 'success'}
                    size="sm"
                    dot
                  >
                    {meta.activeBacklogs} active
                  </Badge>
                }
              >
                <CardTitle>Backlogs and arrears</CardTitle>
                <CardDescription>Subjects that did not clear in the first attempt</CardDescription>
              </CardHeader>

              {board.backlogs.length === 0 && board.clearedBacklogs.length === 0 ? (
                <EmptyState
                  icon={<CheckIcon />}
                  title="No backlogs are recorded"
                  description="Every subject on your record has been cleared in the first attempt."
                />
              ) : (
                <ul className="divide-y divide-line/80">
                  {[...board.backlogs, ...board.clearedBacklogs].map((row) => (
                    <li
                      key={`${row.code}-${row.semester}-${row.cleared ? 'cleared' : 'open'}`}
                      className="flex items-start gap-3 px-5 py-3"
                    >
                      <span
                        className={cn(
                          'mt-1 h-2.5 w-2.5 shrink-0 rounded-full',
                          row.cleared ? 'bg-brand-500' : 'bg-rose-600'
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-navy-900">{row.title}</p>
                        <p className="text-xs text-muted">
                          {row.code} · Semester {row.semester} · {row.credits} credits · attempt{' '}
                          {row.attempts}
                        </p>
                      </div>
                      <Badge variant={row.cleared ? 'success' : 'danger'} size="sm">
                        {row.cleared ? `Cleared in sem ${row.clearedIn}` : 'Active'}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader
                action={
                  <Badge variant="neutral" size="sm">
                    {student.achievements.length} recorded
                  </Badge>
                }
              >
                <CardTitle>Academic achievements</CardTitle>
                <CardDescription>Prizes, merit lists and roles on record</CardDescription>
              </CardHeader>

              {student.achievements.length === 0 ? (
                <EmptyState
                  icon={<GraduationIcon />}
                  title="No achievements are recorded"
                  description="The department can add your academic achievements to this list."
                />
              ) : (
                <ul className="divide-y divide-line/80">
                  {student.achievements.map((item) => (
                    <li key={`${item.title}-${item.awardedOn}`} className="px-5 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium text-navy-900">{item.title}</p>
                        {item.category && (
                          <Badge variant="brand" size="sm">
                            {item.category}
                          </Badge>
                        )}
                      </div>
                      {item.description && (
                        <p className="mt-1 text-xs text-muted">{item.description}</p>
                      )}
                      {item.awardedOn && (
                        <p className="mt-1 text-[11px] text-muted">{formatDate(item.awardedOn)}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Grade scale</CardTitle>
              <CardDescription>
                SGPA and CGPA use these grade points, weighted by credits
              </CardDescription>
            </CardHeader>
            <div className="flex flex-wrap gap-2 px-5 py-4">
              {meta.gradeScale.map((band) => (
                <span
                  key={band.grade}
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-canvas/40 px-2.5 py-1 text-xs text-navy-800"
                >
                  <span className="font-semibold">{band.grade}</span>
                  <span className="text-muted">{band.min}%+</span>
                  <span className="text-muted tabular">{band.points} points</span>
                </span>
              ))}
            </div>
            <p className="border-t border-line px-5 py-3 text-xs text-muted">
              Pass mark is {meta.passMark}% for each subject.
              {meta.isSample &&
                ' These records are sample data for the demo. Replace them with the official result sheets when they are available.'}
            </p>
          </Card>
        </>
      )}
    </div>
  );
}
