import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/authStore';
import { useToast } from '../context/toastStore';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { initials } from '../lib/format';

const demoAccounts = [
  { role: 'Administrator', email: 'admin@college.edu', password: 'Admin@123' },
  { role: 'Faculty', email: 'meera.iyer@college.edu', password: 'Faculty@123' },
  { role: 'Student', email: 'student@college.edu', password: 'Student@123' },
];

const homeFor = (role) => (role === 'student' ? '/portal' : '/');

/** Sign-in screen. The API checks the password and returns the session token. */
export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const { error: toastError, success } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  if (!loading && user) {
    return <Navigate to={homeFor(user.role)} replace />;
  }

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage('');

    try {
      const account = await login(form.email, form.password);
      success(`Signed in as ${account.name}`);
      const target = location.state?.from || homeFor(account.role);
      navigate(target, { replace: true });
    } catch (loginError) {
      setMessage(loginError.message);
      toastError(loginError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (account) => {
    setForm({ email: account.email, password: account.password });
    setMessage('');
  };

  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between bg-navy-950 p-10 lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-md bg-brand-600 font-display text-sm font-semibold text-paper">
            SS
          </span>
          <span className="leading-tight">
            <span className="block font-display text-base font-semibold text-paper">
              Smart Student
            </span>
            <span className="eyebrow block text-[10px] text-navy-300">
              Management system
            </span>
          </span>
        </div>

        <div className="max-w-lg">
          <p className="eyebrow text-navy-300">Department of Computer Science</p>
          <h1 className="mt-3 font-display text-[38px] font-semibold leading-[1.15] text-paper">
            An academic office that notices the student before the result does.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-navy-200">
            Attendance, assessment marks, assignments and early academic risk in one
            register. Administrators run the term, faculty teach and evaluate, and every
            student sees their own record.
          </p>

          <ul className="mt-8 space-y-3 text-sm text-navy-200">
            {[
              'Live attendance and assessment figures from the database',
              'Transparent risk rules with a reason for every case',
              'AI assistant that answers only from the student record',
              'Study planner built around deadlines and weak subjects',
            ].map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                {line}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-navy-300">
          Semester 5 · Academic year 2026–27 · {initials('Academic office')}
        </p>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-md bg-brand-600 font-display text-sm font-semibold text-paper">
              SS
            </span>
            <span className="leading-tight">
              <span className="block font-display text-[15px] font-semibold text-navy-900">
                Smart Student
              </span>
              <span className="eyebrow block text-[10px]">Management system</span>
            </span>
          </div>

          <h2 className="font-display text-2xl font-semibold text-navy-900">Sign in</h2>
          <p className="mt-1.5 text-sm text-muted">
            Use your college account. Your role decides what you can see.
          </p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {message && (
              <p
                role="alert"
                className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-700/15"
              >
                {message}
              </p>
            )}

            <Input
              label="College email"
              type="email"
              autoComplete="username"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              placeholder="name@college.edu"
              required
            />

            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              placeholder="••••••••"
              required
            />

            <Button type="submit" className="w-full" loading={submitting}>
              Sign in
            </Button>
          </form>

          <div className="mt-8 border-t border-line pt-5">
            <p className="eyebrow">Demo accounts</p>
            <div className="mt-2 grid gap-2">
              {demoAccounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => fillDemo(account)}
                  className="flex items-center justify-between rounded-md border border-line bg-paper px-3 py-2 text-left text-xs transition-colors hover:border-brand-300 hover:bg-brand-50/50"
                >
                  <span className="font-semibold text-navy-800">{account.role}</span>
                  <span className="text-muted">{account.email}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-muted">
              Select an account to fill the form, then press Sign in.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
