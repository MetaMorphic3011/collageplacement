import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth, signUpStudent, signInWithPassword } from '../lib/auth';
import { Alert, Button, Field, Modal, inputClass } from './ui';
import { BRANCHES, COURSES, SECTIONS } from '../lib/types';
import { GraduationCap, Briefcase, ArrowRight } from 'lucide-react';

export function AuthScreen() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signupOpen, setSignupOpen] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signInWithPassword(email.trim().toLowerCase(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      <header className="border-b-2 border-maroon-800/15 bg-gradient-to-r from-maroon-900 via-maroon-800 to-maroon-900">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gold-400 text-maroon-900 shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="font-semibold tracking-wide text-cream-50">College Placement System</p>
            <p className="text-xs text-gold-300">Training &amp; Placement Cell</p>
          </div>
        </div>
        <div className="h-0.5 bg-gradient-to-r from-gold-400 via-gold-300 to-gold-400" />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Welcome back</h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Good to see you again — sign in with your email and we'll take you straight to your portal.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-xl border-2 border-maroon-800/10 bg-white p-6 shadow-sm"
          >
            {error && <Alert kind="error" message={error} />}
            <Field label="Email">
              <input
                type="email"
                className={inputClass}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
                required
                autoComplete="username"
              />
            </Field>
            <Field label="Password">
              <input
                type="password"
                className={inputClass}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
                required
                autoComplete="current-password"
              />
            </Field>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
            <p className="text-center text-sm text-slate-500">
              New student?{' '}
              <button
                type="button"
                className="font-medium text-maroon-700 hover:text-maroon-800 hover:underline"
                onClick={() => setSignupOpen(true)}
              >
                Register here
              </button>
            </p>
          </form>

          <div className="mt-5 rounded-xl border border-maroon-800/10 bg-white/70 p-4 text-xs text-slate-500">
            <p className="mb-1.5 font-medium text-maroon-800">Just exploring?</p>
            <p className="mb-2">Try the portal with one of our sample accounts:</p>
            <p>Student — priya.reddy@college.edu / Student@123</p>
            <p>Placement Cell — bajethaparthik030330@gmail.com / Parthik3011@</p>
            <p>Management — principal@college.edu / Mgmt@123</p>
          </div>
        </div>
      </main>

      <footer className="border-t border-maroon-800/10 bg-white/60 py-5 text-center text-xs text-slate-400">
        <p>Made with care by the Training &amp; Placement Cell, for our students.</p>
        <p className="mt-1">Facing trouble signing in? Write to us at placement.office@college.edu — we usually reply within a day.</p>
      </footer>

      <SignupModal open={signupOpen} onClose={() => setSignupOpen(false)} />
    </div>
  );
}

function SignupModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    course: 'B.Tech',
    branch: 'Computer Science',
    section: 'A',
    cgpa: '',
    phone: '',
    password: '',
    confirm: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSignup(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (form.password !== form.confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (form.phone && !/^\d{10}$/.test(form.phone.replace(/\s/g, ''))) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    const cgpa = Number(form.cgpa);
    if (!form.cgpa || Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
      setError('Enter a valid CGPA between 0 and 10.');
      return;
    }
    setBusy(true);
    try {
      await signUpStudent({ ...form, cgpa });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Student Registration" wide>
      {done ? (
        <div className="space-y-4 py-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <Briefcase className="h-5 w-5" />
          </div>
          <p className="font-medium text-slate-900">Registration complete</p>
          <p className="text-sm text-slate-500">
            Your account is ready. Head back to the sign-in page and use your email and password to enter the portal.
          </p>
          <Button className="w-full" onClick={onClose}>
            <ArrowRight className="h-4 w-4" /> Back to sign in
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSignup} className="space-y-4">
          {error && <Alert kind="error" message={error} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full Name">
              <input className={inputClass} value={form.full_name} onChange={(e) => set('full_name', e.target.value)} placeholder="e.g. Aarav Sharma" required />
            </Field>
            <Field label="Email" hint="Your email becomes your login ID">
              <input type="email" className={inputClass} value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@college.edu" required />
            </Field>
            <Field label="Phone Number" hint="10-digit mobile number">
              <input type="tel" className={inputClass} value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="e.g. 9876543210" />
            </Field>
            <Field label="Course">
              <select className={inputClass} value={form.course} onChange={(e) => set('course', e.target.value)}>
                {COURSES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Branch">
              <select className={inputClass} value={form.branch} onChange={(e) => set('branch', e.target.value)}>
                {BRANCHES.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </Field>
            <Field label="Section">
              <select className={inputClass} value={form.section} onChange={(e) => set('section', e.target.value)}>
                {SECTIONS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="CGPA" hint="Between 0 and 10">
              <input type="number" step="0.01" min="0" max="10" className={inputClass} value={form.cgpa} onChange={(e) => set('cgpa', e.target.value)} placeholder="e.g. 8.50" required />
            </Field>
            <Field label="Password" hint="At least 6 characters">
              <input type="password" className={inputClass} value={form.password} onChange={(e) => set('password', e.target.value)} required />
            </Field>
            <Field label="Confirm Password">
              <input type="password" className={inputClass} value={form.confirm} onChange={(e) => set('confirm', e.target.value)} required />
            </Field>
          </div>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Creating account…' : 'Create account'}
          </Button>
        </form>
      )}
    </Modal>
  );
}
