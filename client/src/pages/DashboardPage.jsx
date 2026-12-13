import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import StatCard from '../components/ui/StatCard';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import {
  AttendanceIcon,
  PlusIcon,
  ReportsIcon,
  StudentsIcon,
} from '../components/icons';

const stats = [
  { label: 'Total students', value: '1,284', change: '4.2%', hint: 'vs last term', icon: <StudentsIcon size={18} />, tone: 'brand' },
  { label: 'Today attendance', value: '92.4%', change: '1.8%', hint: 'vs yesterday', icon: <AttendanceIcon size={18} />, tone: 'success' },
  { label: 'At-risk students', value: '37', change: '3', hint: 'below 75% attendance', icon: <ReportsIcon size={18} />, tone: 'warning', changeTone: 'down' },
];

const rows = [
  { roll: 'CS21-014', name: 'Aarav Sharma', course: 'Data Structures', attendance: '94%', status: 'Good' },
  { roll: 'CS21-021', name: 'Sneha Patil', course: 'Operating Systems', attendance: '71%', status: 'At risk' },
  { roll: 'CS21-033', name: 'Rahul Verma', course: 'Database Systems', attendance: '88%', status: 'Good' },
  { roll: 'CS21-040', name: 'Isha Nair', course: 'Computer Networks', attendance: '62%', status: 'Critical' },
];

const badgeFor = (status) =>
  status === 'Good' ? 'success' : status === 'At risk' ? 'warning' : 'danger';

/** Example dashboard screen. It shows the design system in a real layout. */
export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-ink sm:text-2xl">Overview</h2>
          <p className="mt-1 text-sm text-muted">
            Semester 5 · Computer Science · Updated 10 minutes ago
          </p>
        </div>
        <Button leftIcon={<PlusIcon size={16} />}>Add student</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </div>

      <Card>
        <CardHeader action={<Button variant="outline" size="sm">Export</Button>}>
          <CardTitle>Attendance by student</CardTitle>
          <CardDescription>Latest week of classes</CardDescription>
        </CardHeader>

        <Table>
          <THead>
            <Tr>
              <Th>Roll number</Th>
              <Th>Student</Th>
              <Th>Course</Th>
              <Th align="right">Attendance</Th>
              <Th>Status</Th>
            </Tr>
          </THead>
          <TBody>
            {rows.map((row) => (
              <Tr key={row.roll}>
                <Td className="font-medium text-slate-900">{row.roll}</Td>
                <Td>{row.name}</Td>
                <Td className="text-muted">{row.course}</Td>
                <Td align="right" className="font-medium">{row.attendance}</Td>
                <Td>
                  <Badge variant={badgeFor(row.status)} dot>
                    {row.status}
                  </Badge>
                </Td>
              </Tr>
            ))}
          </TBody>
        </Table>

        <CardContent className="border-t border-line py-4 text-sm text-muted">
          This page uses only the shared components. It is a design sample, not a feature.
        </CardContent>
      </Card>
    </div>
  );
}
