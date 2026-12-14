import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import ProgressBar from '../components/ui/ProgressBar';
import StatCard from '../components/ui/StatCard';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import ScoreBandChart from '../components/charts/ScoreBandChart';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { fetchPerformance } from '../api/academics.api';
import { formatNumber, formatPercent } from '../lib/format';
import { scoreTone } from '../lib/risk';
import { BookIcon, ReportsIcon, TrendIcon } from '../components/icons';

export default function PerformancePage() {
  const load = useCallback(() => fetchPerformance(), []);
  const { data, loading, error, reload } = useApi(load);
  const performance = data?.data;

  const ranked = performance
    ? [...performance.courses].sort((a, b) => b.averageScore - a.averageScore)
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Academic · Performance"
        title="Assessment performance"
        description="Averages from every recorded internal, assignment and exam mark in the semester."
      />

      {loading && (
        <Card>
          <LoadingState rows={7} />
        </Card>
      )}

      {error && (
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      )}

      {performance && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Overall average"
              value={formatPercent(performance.overallAverage)}
              hint="all courses this term"
              icon={<TrendIcon size={16} />}
              tone="brand"
            />
            <StatCard
              label="Marks recorded"
              value={formatNumber(performance.totalAssessments)}
              hint="across six courses"
              icon={<ReportsIcon size={16} />}
              tone="navy"
            />
            <StatCard
              label="Courses tracked"
              value={performance.courses.length}
              hint="Semester 5 · CSE"
              icon={<BookIcon size={16} />}
              tone="success"
            />
          </div>

          <div className="grid items-start gap-4 xl:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Score distribution</CardTitle>
                <CardDescription>Students by average score</CardDescription>
              </CardHeader>
              <div className="h-60 min-w-0 overflow-hidden px-3 py-4 sm:px-5">
                <ScoreBandChart data={performance.bands} />
              </div>
              <div className="flex items-center justify-between border-t border-line px-5 py-3 text-xs text-muted">
                <span>
                  Students above 60%{' '}
                  <span className="font-semibold text-navy-800">
                    {formatNumber(
                      performance.bands
                        .slice(2)
                        .reduce((sum, band) => sum + band.count, 0)
                    )}
                  </span>
                </span>
                <span>
                  Below 50%{' '}
                  <span className="font-semibold text-rose-700">
                    {formatNumber(performance.bands[0]?.count || 0)}
                  </span>
                </span>
              </div>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Top performers</CardTitle>
                <CardDescription>Highest average this term</CardDescription>
              </CardHeader>
              <ul className="divide-y divide-line/80">
                {performance.topStudents.map((student, index) => (
                  <li key={student.id}>
                    <Link
                      to={`/students/${student.id}`}
                      className="flex items-center gap-3 px-5 py-3 hover:bg-canvas/50"
                    >
                      <span className="w-5 text-xs font-semibold text-navy-300 tabular">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-navy-900">
                          {student.name}
                        </span>
                        <span className="block text-xs text-muted">{student.rollNumber}</span>
                      </span>
                      <span className="text-sm font-semibold text-brand-800 tabular">
                        {formatPercent(student.averageScore)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Course averages</CardTitle>
                <CardDescription>Best to lowest</CardDescription>
              </CardHeader>
              <ul className="space-y-3 px-5 py-4">
                {ranked.map((course) => (
                  <li key={course.id}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-navy-800">{course.code}</span>
                      <span className="font-semibold text-navy-800 tabular">
                        {formatPercent(course.averageScore)}
                      </span>
                    </div>
                    <ProgressBar
                      value={course.averageScore}
                      tone={scoreTone(course.averageScore)}
                    />
                    <p className="mt-1 truncate text-[11px] text-muted">{course.title}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Course detail</CardTitle>
              <CardDescription>
                Highest score and number of assessments recorded per course
              </CardDescription>
            </CardHeader>
            <Table>
              <THead>
                <Tr>
                  <Th>Course</Th>
                  <Th>Faculty</Th>
                  <Th align="right">Assessments</Th>
                  <Th align="right">Highest</Th>
                  <Th align="right">Average</Th>
                  <Th>Standing</Th>
                </Tr>
              </THead>
              <TBody>
                {performance.courses.map((course) => (
                  <Tr key={course.id}>
                    <Td>
                      <p className="font-medium text-navy-900">{course.title}</p>
                      <p className="text-xs text-muted">{course.code}</p>
                    </Td>
                    <Td className="text-muted">{course.faculty}</Td>
                    <Td align="right" className="tabular text-muted">
                      {course.assessments}
                    </Td>
                    <Td align="right" className="tabular text-muted">
                      {formatPercent(course.highestScore)}
                    </Td>
                    <Td align="right" className="font-semibold text-navy-900 tabular">
                      {formatPercent(course.averageScore)}
                    </Td>
                    <Td>
                      <Badge
                        variant={course.averageScore >= 60 ? 'success' : 'warning'}
                        size="sm"
                        dot
                      >
                        {course.averageScore >= 60 ? 'Healthy' : 'Needs review'}
                      </Badge>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
