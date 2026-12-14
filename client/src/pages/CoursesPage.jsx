import { useCallback } from 'react';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import { Card, CardContent } from '../components/ui/Card';
import ProgressBar from '../components/ui/ProgressBar';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import useApi from '../hooks/useApi';
import { fetchCourses } from '../api/academics.api';
import { formatNumber, formatPercent } from '../lib/format';
import { attendanceTone, scoreTone } from '../lib/risk';
import { BookIcon, StudentsIcon } from '../components/icons';

export default function CoursesPage() {
  const load = useCallback(() => fetchCourses(), []);
  const { data, loading, error, reload } = useApi(load);
  const courses = data?.data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Academic · Courses"
        title="Course catalogue"
        description="The six courses of Semester 5, with live attendance and assessment figures from the register."
        actions={
          <Badge variant="navy" dot>
            {courses.length} courses
          </Badge>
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

      {!loading && !error && courses.length === 0 && (
        <Card>
          <EmptyState
            icon={<BookIcon />}
            title="No courses yet"
            description="Add courses to the semester to start tracking attendance and marks."
          />
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {courses.map((course) => (
          <Card key={course.id} className="flex flex-col">
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <p className="font-display text-lg font-semibold text-navy-900">
                  {course.code}
                </p>
                <p className="mt-0.5 text-sm text-muted">{course.title}</p>
              </div>
              <Badge variant="brand" size="sm">
                {course.credits} credits
              </Badge>
            </div>

            <CardContent className="flex-1 space-y-4">
              <p className="text-sm text-navy-700">{course.faculty}</p>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-muted">Attendance</span>
                  <span className="font-semibold text-navy-800 tabular">
                    {formatPercent(course.attendancePct)}
                  </span>
                </div>
                <ProgressBar
                  value={course.attendancePct}
                  tone={attendanceTone(course.attendancePct)}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-muted">Average score</span>
                  <span className="font-semibold text-navy-800 tabular">
                    {formatPercent(course.averageScore)}
                  </span>
                </div>
                <ProgressBar value={course.averageScore} tone={scoreTone(course.averageScore)} />
              </div>
            </CardContent>

            <div className="flex items-center justify-between border-t border-line px-5 py-3 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <StudentsIcon size={14} />
                {formatNumber(course.students)} students
              </span>
              <span>{formatNumber(course.sessions)} class records</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
