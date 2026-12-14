import { Link } from 'react-router-dom';
import Badge from '../ui/Badge';
import ProgressBar from '../ui/ProgressBar';
import { ChevronRightIcon } from '../icons';
import { riskLabel, riskVariant, scoreTone } from '../../lib/risk';
import { formatPercent } from '../../lib/format';

/** Students below the attendance or score threshold, worst first. */
export default function RiskList({ students = [] }) {
  if (students.length === 0) {
    return (
      <p className="px-5 py-8 text-center text-sm text-muted">
        No students are below the attendance or score threshold.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-line/80">
      {students.map((student) => (
        <li key={student.id}>
          <Link
            to={`/students/${student.id}`}
            className="block px-5 py-3 transition-colors hover:bg-canvas/50"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-navy-900">{student.name}</p>
                <p className="text-xs text-muted">
                  {student.rollNumber} · Section {student.section}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <Badge variant={riskVariant(student.risk)} size="sm" dot>
                  {riskLabel(student.risk)}
                </Badge>
                <ChevronRightIcon size={15} className="text-navy-300" />
              </div>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-4">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] text-muted">
                  <span>Attendance</span>
                  <span className="font-semibold text-navy-800 tabular">
                    {formatPercent(student.attendancePct)}
                  </span>
                </div>
                <ProgressBar value={student.attendancePct} tone="danger" />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] text-muted">
                  <span>Score</span>
                  <span className="font-semibold text-navy-800 tabular">
                    {formatPercent(student.averageScore)}
                  </span>
                </div>
                <ProgressBar
                  value={student.averageScore}
                  tone={scoreTone(student.averageScore)}
                />
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
