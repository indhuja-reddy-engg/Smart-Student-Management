import { useState } from 'react';
import PageHeader from '../components/PageHeader';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { downloadReport } from '../api/features.api';
import { useToast } from '../context/toastStore';
import { DownloadIcon, ReportsIcon } from '../components/icons';

const reports = [
  {
    type: 'attendance',
    title: 'Attendance register',
    description:
      'One row per student and course: classes held, classes attended, percentage and shortage flag.',
  },
  {
    type: 'performance',
    title: 'Academic performance',
    description:
      'Overall attendance, average score and the risk band for every student in your scope.',
  },
  {
    type: 'risk',
    title: 'Academic risk',
    description:
      'The same figures with the risk score and the written reason for each classification.',
  },
  {
    type: 'courses',
    title: 'Course performance',
    description:
      'Course-level totals: enrolment, sessions, attendance and the average assessment score.',
  },
];

/** CSV exports, built on the server from the same queries the screens use. */
export default function ReportsPage() {
  const [busy, setBusy] = useState('');
  const { success, error: toastError } = useToast();

  const run = async (report) => {
    setBusy(report.type);
    try {
      await downloadReport(report.type);
      success(`${report.title} downloaded`);
    } catch (downloadError) {
      toastError(downloadError.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration · Reports"
        title="Reports"
        description="Every file is generated on the server from live records. Faculty exports contain only their own courses."
        actions={
          <Badge variant="navy" dot>
            CSV
          </Badge>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        {reports.map((report) => (
          <Card key={report.type} className="flex flex-col">
            <CardHeader>
              <CardTitle>{report.title}</CardTitle>
              <CardDescription>{report.description}</CardDescription>
            </CardHeader>
            <CardContent className="mt-auto flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                <ReportsIcon size={14} />
                {report.type}-report.csv
              </span>
              <Button
                variant="outline"
                size="sm"
                loading={busy === report.type}
                onClick={() => run(report)}
                leftIcon={<DownloadIcon size={15} />}
              >
                Download
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-xs text-muted">
        PDF export is not built yet. The CSV files open in Excel, Numbers and Google Sheets.
      </p>
    </div>
  );
}
