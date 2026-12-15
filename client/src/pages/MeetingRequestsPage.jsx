import { useCallback, useEffect, useState } from 'react';
import {
  fetchMeetingRequests,
  updateMeetingRequest,
} from '../api/features.api';

export default function MeetingRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState('');

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const result = await fetchMeetingRequests();
      setRequests(result.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load meeting requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function changeStatus(requestId, status) {
    try {
      setUpdatingId(requestId);
      setError('');

      await updateMeetingRequest(requestId, { status });
      await loadRequests();
    } catch (err) {
      setError(err.message || 'Unable to update request.');
    } finally {
      setUpdatingId('');
    }
  }

  if (loading) {
    return <div className="p-6 text-slate-500">Loading meeting requests...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Meeting Requests</h1>
        <p className="mt-1 text-sm text-slate-500">
          Review and manage mentorship meeting requests.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {requests.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h2 className="font-semibold text-slate-800">No meeting requests</h2>
          <p className="mt-2 text-sm text-slate-500">
            New student requests will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((request) => (
            <article
              key={request._id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">
                    {request.student?.name || 'Student'}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {request.student?.rollNumber || ''}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Mentor: {request.mentor?.name || 'Not available'}
                  </p>
                </div>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium capitalize text-slate-700">
                  {request.status}
                </span>
              </div>

              <p className="mt-4 whitespace-pre-wrap text-sm text-slate-700">
                {request.message}
              </p>

              {request.preferredDate && (
                <p className="mt-3 text-sm text-slate-500">
                  Preferred date:{' '}
                  {new Date(request.preferredDate).toLocaleString()}
                </p>
              )}

              {request.responseNote && (
                <p className="mt-2 text-sm text-slate-500">
                  Response: {request.responseNote}
                </p>
              )}

              {request.status === 'pending' && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    disabled={updatingId === request._id}
                    onClick={() => changeStatus(request._id, 'accepted')}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Accept
                  </button>

                  <button
                    disabled={updatingId === request._id}
                    onClick={() => changeStatus(request._id, 'rejected')}
                    className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              )}

              {request.status === 'accepted' && (
                <button
                  disabled={updatingId === request._id}
                  onClick={() => changeStatus(request._id, 'completed')}
                  className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  Mark completed
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}