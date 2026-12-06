import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import { AuthScreen } from './components/AuthScreen';
import { Layout } from './components/Layout';
import { DrivesPage } from './components/student/DrivesPage';
import { TrackerPage } from './components/student/TrackerPage';
import { StudentOffCampusPage } from './components/student/StudentOffCampusPage';
import { ProfilePage } from './components/student/ProfilePage';
import { PolicyPage } from './components/student/PolicyPage';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { CompanyManagement } from './components/admin/CompanyManagement';
import { CandidateSearch } from './components/admin/CandidateSearch';
import { StatusAndOffers } from './components/admin/StatusAndOffers';
import { OffCampusReview } from './components/admin/OffCampusReview';
import { ManagementOverview } from './components/management/ManagementOverview';
import { StudentRecords } from './components/management/StudentRecords';
import { AnalyticsPage } from './components/management/AnalyticsPage';

const DEFAULT_PAGE: Record<string, string> = {
  student: 'drives',
  placement_admin: 'dashboard',
  management: 'overview',
};

function Portal() {
  const { session, loading } = useAuth();
  const [page, setPage] = useState('drives');

  useEffect(() => {
    if (session) setPage(DEFAULT_PAGE[session.role] ?? 'drives');
  }, [session]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-400">Loading…</p>
      </div>
    );
  }

  if (!session) return <AuthScreen />;

  function renderPage() {
    switch (`${session!.role}:${page}`) {
      // Student
      case 'student:drives': return <DrivesPage />;
      case 'student:tracker': return <TrackerPage />;
      case 'student:offcampus': return <StudentOffCampusPage />;
      case 'student:profile': return <ProfilePage />;
      case 'student:policy': return <PolicyPage />;
      // Admin
      case 'placement_admin:dashboard': return <AdminDashboard />;
      case 'placement_admin:companies': return <CompanyManagement />;
      case 'placement_admin:candidates': return <CandidateSearch />;
      case 'placement_admin:offers': return <StatusAndOffers />;
      case 'placement_admin:offcampus': return <OffCampusReview />;
      case 'placement_admin:policy': return <PolicyPage />;
      // Management
      case 'management:overview': return <ManagementOverview />;
      case 'management:records': return <StudentRecords />;
      case 'management:analytics': return <AnalyticsPage />;
      case 'management:policy': return <PolicyPage />;
      default: return <AdminDashboard />;
    }
  }

  return (
    <Layout active={page} onNavigate={setPage}>
      {renderPage()}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Portal />
    </AuthProvider>
  );
}
