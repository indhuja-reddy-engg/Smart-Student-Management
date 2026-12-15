import { useCallback, useEffect, useState } from 'react';
import {
  createMeetingRequest,
  fetchMyMeetingRequests,
  fetchMyMentor,
} from '../api/features.api';

export default function MyMentorPage() {
  const [mentor, setMentor] = useState(null);
  const [requests, setRequests] = useState([]);
  const [message, setMessage] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const [mentorResult, requestResult] = await Promise.all([
        fetchMyMentor(),
        fetchMyMeetingRequests(),
      ]);

      setMentor(mentorResult.data || null);
      setRequests(requestResult.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load mentorship information.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function submitRequest(event) {
    event.preventDefault();

    if (!message.trim()) {
      setError('Please describe why you want to meet your mentor.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      await createMeetingRequest({
        message: message.trim(),
        preferredDate: preferredDate || undefined,
      });

      setMessage('');
      setPreferredDate('');
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to submit your request.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="p-6 text-slate-500">Loading mentor details...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Mentor</h1>
        <p className="mt-1 text-sm text-slate-500">
          Connect with your faculty mentor and request a meeting.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {!mentor ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <h2 className="font-semibold text-slate-800">
            No mentor assigned yet
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Please contact your college administrator to get a faculty mentor
            assigned.
          </p>
        </div>
      ) : (
        <>
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              Mentor details
            </h2>

            <div className="mt-4 space-y-2 text-sm text-slate-600">
              <p>
                <strong className="text-slate-800">Name:</strong>{' '}
                {mentor.name}
              </p>
              <p>
                <strong className="text-slate-800">Designation:</strong>{' '}
                {mentor.designation || 'Faculty'}
              </p>
              <p>
                <strong className="text-slate-800">Department:</strong>{' '}
                {mentor.department || 'Not specified'}
              </p>
              <p>
                <strong className="text-slate-800">Email:</strong>{' '}
                {mentor.email || 'Not available'}
              </p>
              <p>
                <strong className="text-slate-800">Office:</strong>{' '}
                {mentor.office || 'Not specified'}
              </p>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              Request a meeting
            </h2>

            <form onSubmit={submitRequest} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Reason for meeting
                </label>
                <textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  rows={4}
                  placeholder="Describe what you would like to discuss..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Preferred date and time (optional)
                </label>
                <input
                  type="datetime-local"
                  value={preferredDate}
                  onChange={(event) => setPreferredDate(event.target.value)}
                  min={new Date().toISOString().slice(0, 16)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Send meeting request'}
              </button>
            </form>
          </section>
        </>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          My meeting requests
        </h2>

        {requests.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            You haven't submitted any meeting requests yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {requests.map((request) => (
              <div
                key={request._id}
                className="rounded-lg border border-slate-100 p-4"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="text-sm text-slate-700">{request.message}</p>
                  <span className="text-xs font-semibold capitalize text-blue-700">
                    {request.status}
                  </span>
                </div>

                {request.preferredDate && (
                  <p className="mt-2 text-xs text-slate-500">
                    Preferred: {new Date(request.preferredDate).toLocaleString()}
                  </p>
                )}

                {request.responseNote && (
                  <p className="mt-2 text-sm text-slate-500">
                    Mentor response: {request.responseNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}