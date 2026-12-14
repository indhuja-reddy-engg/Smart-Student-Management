import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import ProgressBar from '../components/ui/ProgressBar';
import Select from '../components/ui/Select';
import { Card } from '../components/ui/Card';
import { Table, TBody, Td, Th, THead, Tr } from '../components/ui/Table';
import Pagination from '../components/Pagination';
import LoadingState from '../components/feedback/LoadingState';
import ErrorState from '../components/feedback/ErrorState';
import { SearchIcon, PlusIcon, ChevronRightIcon, FilterIcon } from '../components/icons';
import useApi from '../hooks/useApi';
import useDebouncedValue from '../hooks/useDebouncedValue';
import { createStudent, fetchCourses, fetchStudents } from '../api/academics.api';
import { formatNumber, formatPercent } from '../lib/format';
import { attendanceTone, riskLabel, riskVariant, scoreTone } from '../lib/risk';

const sortOptions = [
  { value: 'name:asc', label: 'Name (A–Z)' },
  { value: 'rollNumber:asc', label: 'Roll number' },
  { value: 'attendance:asc', label: 'Attendance (low first)' },
  { value: 'attendance:desc', label: 'Attendance (high first)' },
  { value: 'score:desc', label: 'Score (high first)' },
];

const riskOptions = [
  { value: 'healthy', label: 'On track' },
  { value: 'at-risk', label: 'At risk' },
  { value: 'critical', label: 'Critical' },
];

const emptyForm = {
  name: '',
  rollNumber: '',
  email: '',
  phone: '',
  section: 'A',
  advisor: 'Dr. Meera Iyer',
};

/**
 * The list. A navigation with a new search term remounts this view through
 * the key below, so the input and the query start from the same value.
 */
function StudentsView({ initialQ, initialRisk, initialNew }) {
  const [searchParams, setSearchParams] = useSearchParams();

  const [term, setTerm] = useState(initialQ);
  const [course, setCourse] = useState('');
  const [risk, setRisk] = useState(initialRisk);
  const [sortValue, setSortValue] = useState('name:asc');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(initialNew);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const query = useDebouncedValue(term, 350);
  const [sort, direction] = sortValue.split(':');

  const load = useCallback(
    () =>
      fetchStudents({
        q: query,
        course,
        risk,
        sort,
        direction,
        page,
        limit: 8,
      }),
    [query, course, risk, sort, direction, page]
  );

  const { data, loading, error, reload } = useApi(load);
  const courses = useApi(useCallback(() => fetchCourses(), []));

  const rows = data?.data || [];
  const pagination = data?.pagination;

  const updateFilter = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const clearFilters = () => {
    setTerm('');
    setCourse('');
    setRisk('');
    setSortValue('name:asc');
    setPage(1);
  };

  const hasFilters = Boolean(term || course || risk || sortValue !== 'name:asc');

  const closeModal = () => {
    setModalOpen(false);
    if (searchParams.has('new')) setSearchParams({}, { replace: true });
  };

  const submitStudent = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');

    try {
      await createStudent(form);
      closeModal();
      setForm(emptyForm);
      clearFilters();
      reload();
    } catch (submitError) {
      setFormError(submitError.message);
    } finally {
      setSaving(false);
    }
  };

  const setField = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Academic · Students"
        title="Student register"
        description="Search the enrolled students, review their attendance and scores, and open a full academic record."
        actions={
          <Button onClick={() => setModalOpen(true)} leftIcon={<PlusIcon size={16} />}>
            Add student
          </Button>
        }
      />

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_200px_180px_200px_auto]">
          <Input
            id="student-search"
            type="search"
            value={term}
            onChange={(event) => updateFilter(setTerm)(event.target.value)}
            placeholder="Name, roll number or email"
            icon={<SearchIcon size={16} />}
            aria-label="Search the student register"
          />

          <Select
            aria-label="Filter by course"
            value={course}
            onChange={(event) => updateFilter(setCourse)(event.target.value)}
            placeholder="All courses"
            options={(courses.data?.data || []).map((item) => ({
              value: item.id,
              label: `${item.code} · ${item.title}`,
            }))}
          />

          <Select
            aria-label="Filter by risk"
            value={risk}
            onChange={(event) => updateFilter(setRisk)(event.target.value)}
            placeholder="All risk levels"
            options={riskOptions}
          />

          <Select
            aria-label="Sort students"
            value={sortValue}
            onChange={(event) => updateFilter(setSortValue)(event.target.value)}
            options={sortOptions}
          />

          <Button
            variant="ghost"
            onClick={clearFilters}
            disabled={!hasFilters}
            leftIcon={<FilterIcon size={15} />}
            className="h-[38px]"
          >
            Clear
          </Button>
        </div>
      </Card>

      <Card>
        {loading && <LoadingState rows={8} />}

        {error && <ErrorState message={error} onRetry={reload} />}

        {!loading && !error && (
          <>
            <Table>
              <THead>
                <Tr>
                  <Th>Student</Th>
                  <Th>Section</Th>
                  <Th align="center">Courses</Th>
                  <Th>Attendance</Th>
                  <Th>Average score</Th>
                  <Th>Status</Th>
                  <Th aria-label="Open record" />
                </Tr>
              </THead>
              <TBody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center">
                      <p className="text-sm font-semibold text-navy-900">
                        No students match these filters
                      </p>
                      <p className="mt-1 text-sm text-muted">
                        Change the search term or clear the filters.
                      </p>
                      <Button variant="outline" size="sm" className="mt-4" onClick={clearFilters}>
                        Clear filters
                      </Button>
                    </td>
                  </tr>
                )}

                {rows.map((student) => (
                  <Tr key={student.id}>
                    <Td>
                      <Link to={`/students/${student.id}`} className="block max-w-[240px]">
                        <span className="block truncate font-medium text-navy-900 hover:text-brand-700">
                          {student.name}
                        </span>
                        <span className="block truncate text-xs text-muted">
                          {student.rollNumber} · {student.email}
                        </span>
                      </Link>
                    </Td>
                    <Td className="text-muted">{student.section}</Td>
                    <Td align="center" className="tabular text-muted">
                      {student.courseCount}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <ProgressBar
                          value={student.attendancePct}
                          tone={attendanceTone(student.attendancePct)}
                          className="w-20"
                        />
                        <span className="w-12 text-xs font-semibold text-navy-800 tabular">
                          {formatPercent(student.attendancePct)}
                        </span>
                      </div>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <ProgressBar
                          value={student.averageScore}
                          tone={scoreTone(student.averageScore)}
                          className="w-20"
                        />
                        <span className="w-12 text-xs font-semibold text-navy-800 tabular">
                          {formatPercent(student.averageScore)}
                        </span>
                      </div>
                    </Td>
                    <Td>
                      <Badge variant={riskVariant(student.risk)} size="sm" dot>
                        {riskLabel(student.risk)}
                      </Badge>
                    </Td>
                    <Td align="right">
                      <Link
                        to={`/students/${student.id}`}
                        aria-label={`Open ${student.name}`}
                        className="text-navy-300 hover:text-brand-700"
                      >
                        <ChevronRightIcon size={16} />
                      </Link>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>

            <Pagination
              page={pagination?.page || 1}
              pages={pagination?.pages || 1}
              total={pagination?.total || 0}
              limit={pagination?.limit || 8}
              onChange={setPage}
            />
          </>
        )}
      </Card>

      <p className="text-xs text-muted">
        {formatNumber(pagination?.total || 0)} students in the current semester.
      </p>

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title="Add student"
        description="The student joins the current semester and its six courses."
        footer={
          <>
            <Button variant="ghost" onClick={closeModal}>
              Cancel
            </Button>
            <Button form="student-form" type="submit" loading={saving}>
              Save student
            </Button>
          </>
        }
      >
        <form id="student-form" onSubmit={submitStudent} className="space-y-4">
          {formError && (
            <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-700/15">
              {formError}
            </p>
          )}

          <Input label="Full name" value={form.name} onChange={setField('name')} required />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Roll number"
              value={form.rollNumber}
              onChange={setField('rollNumber')}
              placeholder="CS23-101"
              required
            />
            <Input
              label="Section"
              value={form.section}
              onChange={setField('section')}
            />
          </div>
          <Input
            label="College email"
            type="email"
            value={form.email}
            onChange={setField('email')}
            placeholder="name@college.edu"
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Phone" value={form.phone} onChange={setField('phone')} />
            <Input label="Advisor" value={form.advisor} onChange={setField('advisor')} />
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function StudentsPage() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const risk = searchParams.get('risk') || '';
  const isNew = searchParams.get('new') === '1';

  return (
    <StudentsView
      key={`${q}|${risk}|${isNew}`}
      initialQ={q}
      initialRisk={risk}
      initialNew={isNew}
    />
  );
}
