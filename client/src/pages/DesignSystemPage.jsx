import { useState } from 'react';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import Select from '../components/ui/Select';
import StatCard from '../components/ui/StatCard';
import { Table, TBody, Td, TableEmpty, Th, THead, Tr } from '../components/ui/Table';
import Textarea from '../components/ui/Textarea';
import { SearchIcon, StudentsIcon } from '../components/icons';

const swatches = [
  ['brand-600', 'bg-brand-600'],
  ['brand-500', 'bg-brand-500'],
  ['brand-100', 'bg-brand-100'],
  ['ink', 'bg-ink'],
  ['muted', 'bg-muted'],
  ['line', 'bg-line'],
  ['canvas', 'bg-canvas'],
  ['success', 'bg-emerald-600'],
  ['warning', 'bg-amber-500'],
  ['danger', 'bg-rose-600'],
  ['info', 'bg-sky-600'],
];

function Section({ title, description, children }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">{children}</CardContent>
    </Card>
  );
}

/** Shows every reusable component on one page. */
export default function DesignSystemPage() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-ink sm:text-2xl">Design system</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          One set of colors, spacing and components. Build every screen from these
          parts. Change a token in <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">src/index.css</code> and the
          whole app follows.
        </p>
      </div>

      <Section
        title="Colors"
        description="Brand blue for actions. Green, amber and red only for status."
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {swatches.map(([name, cls]) => (
            <div key={name} className="space-y-1.5">
              <div className={`h-14 rounded-lg border border-line ${cls}`} />
              <p className="text-xs text-muted">{name}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography" description="Inter. Four text sizes cover most pages.">
        <div className="space-y-2">
          <p className="text-2xl font-semibold text-ink">Page title · 24px</p>
          <p className="text-base font-semibold text-ink">Section title · 16px</p>
          <p className="text-sm text-slate-700">Body text · 14px, used for most content.</p>
          <p className="text-xs text-muted">Helper text · 12px, for hints and labels.</p>
        </div>
      </Section>

      <Section title="Buttons" description="One primary action per screen. Other actions use outline or ghost.">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="soft">Soft</Button>
          <Button variant="danger">Delete</Button>
          <Button variant="link">Link</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Form fields" description="Label on top. Hint below. Error replaces the hint.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Student name" placeholder="Aarav Sharma" required />
          <Input
            label="Roll number"
            placeholder="CS21-014"
            icon={<SearchIcon size={16} />}
            hint="Use the college roll number."
          />
          <Input label="Email" type="email" defaultValue="aarav@college.edu" error="This email is already registered." />
          <Select
            label="Course"
            placeholder="Select a course"
            options={[
              { value: 'ds', label: 'Data Structures' },
              { value: 'os', label: 'Operating Systems' },
            ]}
          />
          <Input label="Disabled field" defaultValue="Read only" disabled />
          <Select label="Semester" defaultValue="5" options={[{ value: '5', label: 'Semester 5' }]} />
        </div>
        <Textarea label="Remarks" placeholder="Short note for the class teacher" />
      </Section>

      <Section title="Status badges" description="Same color means the same thing on every screen.">
        <div className="flex flex-wrap gap-2">
          <Badge variant="success" dot>Present</Badge>
          <Badge variant="warning" dot>At risk</Badge>
          <Badge variant="danger" dot>Absent</Badge>
          <Badge variant="info" dot>Pending</Badge>
          <Badge variant="brand" dot>Enrolled</Badge>
          <Badge variant="neutral" dot>Draft</Badge>
        </div>
      </Section>

      <Section title="Cards" description="Cards group one idea. Header, content and footer are optional.">
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard label="Total students" value="1,284" change="4.2%" hint="vs last term" icon={<StudentsIcon size={18} />} />
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Basic card</CardTitle>
              <CardDescription>Title, description and body.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-slate-700">
              Use a card for a single topic so the page stays easy to scan.
            </CardContent>
            <CardFooter>
              <Button variant="ghost" size="sm">Cancel</Button>
              <Button size="sm">Save</Button>
            </CardFooter>
          </Card>
        </div>
      </Section>

      <Section title="Tables" description="Scrolls sideways on small screens. Badges show status.">
        <Table>
          <THead>
            <Tr>
              <Th>Roll number</Th>
              <Th>Name</Th>
              <Th align="right">Attendance</Th>
              <Th>Status</Th>
            </Tr>
          </THead>
          <TBody>
            <Tr>
              <Td className="font-medium text-slate-900">CS21-014</Td>
              <Td>Aarav Sharma</Td>
              <Td align="right">94%</Td>
              <Td><Badge variant="success" dot>Good</Badge></Td>
            </Tr>
            <Tr>
              <Td className="font-medium text-slate-900">CS21-040</Td>
              <Td>Isha Nair</Td>
              <Td align="right">62%</Td>
              <Td><Badge variant="danger" dot>Critical</Badge></Td>
            </Tr>
            <TableEmpty colSpan={4}>Add students to see rows here.</TableEmpty>
          </TBody>
        </Table>
      </Section>

      <Section title="Modal and empty state" description="Dialogs keep the same header and footer.">
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setModalOpen(true)}>Open modal</Button>
        </div>
        <div className="rounded-xl border border-dashed border-line">
          <EmptyState
            icon={<StudentsIcon />}
            title="No students yet"
            description="Add your first student to start tracking attendance and marks."
            action={<Button size="sm">Add student</Button>}
          />
        </div>
      </Section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add student"
        description="This opens on top of the page and closes with Escape."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={() => setModalOpen(false)}>Save student</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Full name" placeholder="Aarav Sharma" />
          <Input label="Roll number" placeholder="CS21-014" />
        </div>
      </Modal>
    </div>
  );
}
