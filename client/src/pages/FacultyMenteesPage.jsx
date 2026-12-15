import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { addMenteeNote, fetchMyMentees } from '../api/features.api';

export default function FacultyMenteesPage() {
  const [mentees, setMentees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState('');
  const [notes, setNotes] = useState({});

  const loadMentees = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const result = await fetchMyMentees();
      setMentees(result.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load mentees.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMentees();
  }, [loadMentees]);

  function updateNote(studentId, field, value) {
    setNotes((current) => ({
      ...current,
      [studentId]: {
        area: 'Mentorship',
        riskBand: 'medium',
        ...current[studentId],
        [field]: value,
      },
    }));
  }

  async function saveNote(studentId) {
    const note = notes[studentId];

    if (!note?.note?.trim()) {
      setError('Please enter a follow-up note first.');
      return;
    }

    try {
      setSavingId(studentId);
      setError('');

      await addMenteeNote(studentId, {
        area: note.area || 'Mentorship',
        note: note.note,
        recommendation: note.recommendation || '',
        riskBand: note.riskBand || 'medium',
      });

      setNotes((current) => ({
        ...current,
        [studentId]: {
          area: 'Mentorship',
          riskBand: 'medium',
          note: '',
          recommendation: '',
        },
      }));

      alert('Follow-up note saved successfully.');
    } catch (err) {
      setError(err.message || 'Unable to save note.');
    } finally {
      setSavingId('');
    }
  }

  if (loading) {
    return <div className="p-6 text-slate-500">Loading your mentees...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Mentees</h1>
        <p className="mt-1 text-sm text-slate-500">
          Students assigned to you for academic guidance and follow-up.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {mentees.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h2 className="font-semibold text-slate-800">No mentees assigned</h2>
          <p className="mt-2 text-sm text-slate-500">
            Students assigned to you by the administrator will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {mentees.map((student) => {
            const note = notes[student._id] || {};

            return (
              <section
                key={student._id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-slate-900">
                      {student.name}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {student.rollNumber}
                    </p>
                    <p className="text-sm text-slate-500">{student.email}</p>
                  </div>

                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                    {student.status || 'Active'}
                  </span>
                </div>

                <div className="mt-4">
                  <Link
                    to={`/students/${student._id}`}
                    className="text-sm font-medium text-blue-600 hover:text-blue-800"
                  >
                    View student profile →
                  </Link>
                </div>

                <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                  <h3 className="font-semibold text-slate-800">
                    Add follow-up note
                  </h3>

                  <input
                    value={note.area ?? 'Mentorship'}
                    onChange={(event) =>
                      updateNote(student._id, 'area', event.target.value)
                    }
                    placeholder="Area"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />

                  <textarea
                    value={note.note || ''}
                    onChange={(event) =>
                      updateNote(student._id, 'note', event.target.value)
                    }
                    placeholder="Write your follow-up observations..."
                    rows={3}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />

                  <textarea
                    value={note.recommendation || ''}
                    onChange={(event) =>
                      updateNote(student._id, 'recommendation', event.target.value)
                    }
                    placeholder="Recommendation (optional)"
                    rows={2}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />

                  <select
                    value={note.riskBand || 'medium'}
                    onChange={(event) =>
                      updateNote(student._id, 'riskBand', event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="low">Low priority</option>
                    <option value="medium">Medium priority</option>
                    <option value="high">High priority</option>
                  </select>

                  <button
                    onClick={() => saveNote(student._id)}
                    disabled={savingId === student._id}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {savingId === student._id ? 'Saving...' : 'Save note'}
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}