import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../../lib/auth';
import { api } from '../../lib/api';
import { Alert, Badge, Button, Card, Field, PageHeader, inputClass } from '../ui';
import { BRANCHES, COURSES, SECTIONS } from '../../lib/types';
import { KeyRound, Save } from 'lucide-react';

export function ProfilePage() {
  const { session, refreshStudent } = useAuth();
  const studentOrNull = session?.student;
  const [form, setForm] = useState({
    full_name: studentOrNull?.full_name ?? '',
    course: studentOrNull?.course ?? '',
    branch: studentOrNull?.branch ?? '',
    section: studentOrNull?.section ?? '',
    cgpa: String(studentOrNull?.cgpa ?? ''),
    phone: studentOrNull?.phone ?? '',
  });
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [busy, setBusy] = useState(false);

  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  if (!studentOrNull) return null;

  const student = studentOrNull;
  const email = student.email;

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    const cgpa = Number(form.cgpa);
    if (Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
      setProfileErr('CGPA must be between 0 and 10.');
      return;
    }
    setBusy(true);
    try {
      await api.updateProfile({
        userId: student.id,
        full_name: form.full_name.trim(),
        course: form.course,
        branch: form.branch,
        section: form.section,
        cgpa,
        phone: form.phone.trim(),
      });
      setProfileMsg('Profile updated successfully.');
      await refreshStudent();
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Could not save your changes. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    if (newPw.length < 6) {
      setPwErr('New password must be at least 6 characters.');
      return;
    }
    if (newPw !== confirmPw) {
      setPwErr('New passwords do not match.');
      return;
    }
    try {
      await api.changePassword(student.email, newPw, confirmPw);
      setPwMsg('Password changed successfully.');
      setNewPw('');
      setConfirmPw('');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Could not update your password. Please try again.');
    }
  }

  const placed = student.placement_status === 'placed';

  return (
    <div>
      <PageHeader title="My Profile" subtitle="Review and update your personal and academic details." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Academic Details</h2>
              <Badge className={placed ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' : 'bg-slate-100 text-slate-600 ring-slate-500/20'}>
                {placed ? 'Placed' : 'Unplaced'}
              </Badge>
            </div>
            <p className="text-xs text-slate-400">Signed in as {email} (cannot be changed)</p>
            {profileMsg && <Alert kind="success" message={profileMsg} />}
            {profileErr && <Alert kind="error" message={profileErr} />}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full Name"><input className={inputClass} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></Field>
              <Field label="Phone Number" hint="10-digit mobile number">
                <input type="tel" pattern="[0-9]{10}" className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="e.g. 9876543210" />
              </Field>
              <Field label="Course">
                <select className={inputClass} value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })}>
                  {COURSES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Branch">
                <select className={inputClass} value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })}>
                  {BRANCHES.map((b) => <option key={b}>{b}</option>)}
                </select>
              </Field>
              <Field label="Section">
                <select className={inputClass} value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })}>
                  {SECTIONS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="CGPA"><input type="number" step="0.01" min="0" max="10" className={inputClass} value={form.cgpa} onChange={(e) => setForm({ ...form, cgpa: e.target.value })} required /></Field>
            </div>
            {student.registration_no && (
              <p className="text-xs text-slate-400">Registration number: {student.registration_no}</p>
            )}
            <Button type="submit" disabled={busy}><Save className="h-4 w-4" />{busy ? 'Saving…' : 'Save changes'}</Button>
          </form>
        </Card>

        <Card className="p-6">
          <form onSubmit={changePassword} className="space-y-4">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900"><KeyRound className="h-4 w-4 text-slate-500" />Change Password</h2>
            {pwMsg && <Alert kind="success" message={pwMsg} />}
            {pwErr && <Alert kind="error" message={pwErr} />}
            <Field label="New Password" hint="At least 6 characters"><input type="password" className={inputClass} value={newPw} onChange={(e) => setNewPw(e.target.value)} required /></Field>
            <Field label="Confirm New Password"><input type="password" className={inputClass} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} required /></Field>
            <Button type="submit">Update password</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
