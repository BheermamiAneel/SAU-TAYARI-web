import { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  GuestOnlyRoute,
  HomeRoute,
  RequireStudentAuth,
} from './components/AuthRouteGuards';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CelebrationOverlayHost } from './components/CelebrationOverlayHost';
import { RouteLoadingSkeleton } from './components/RouteLoadingSkeleton';
import { AppProvider } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import { LandingPage } from './pages/LandingPage';
import { lazyWithRetry } from './utils/lazyWithRetry';

const AboutPage = lazyWithRetry(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
);
const AdminDashboardPage = lazyWithRetry(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);
const AdmissionGuidancePage = lazyWithRetry(() =>
  import('./pages/AdmissionGuidancePage').then((m) => ({ default: m.AdmissionGuidancePage })),
);
const AggregateCalculatorPage = lazyWithRetry(() =>
  import('./pages/AggregateCalculatorPage').then((m) => ({ default: m.AggregateCalculatorPage })),
);
const AnnouncementsPage = lazyWithRetry(() =>
  import('./pages/AnnouncementsPage').then((m) => ({ default: m.AnnouncementsPage })),
);
const HomePage = lazyWithRetry(() =>
  import('./pages/HomePage').then((m) => ({ default: m.HomePage })),
);
const LiveTestPage = lazyWithRetry(() =>
  import('./pages/LiveTestPage').then((m) => ({ default: m.LiveTestPage })),
);
const LoginPage = lazyWithRetry(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const MyResultsPage = lazyWithRetry(() =>
  import('./pages/MyResultsPage').then((m) => ({ default: m.MyResultsPage })),
);
const OfficialSauPage = lazyWithRetry(() =>
  import('./pages/OfficialSauPage').then((m) => ({ default: m.OfficialSauPage })),
);
const PastPaperDetailsPage = lazyWithRetry(() =>
  import('./pages/PastPaperDetailsPage').then((m) => ({ default: m.PastPaperDetailsPage })),
);
const ProfilePage = lazyWithRetry(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const RegisterPage = lazyWithRetry(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);
const SettingsPage = lazyWithRetry(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const StudyMaterialsPage = lazyWithRetry(() =>
  import('./pages/StudyMaterialsPage').then((m) => ({ default: m.StudyMaterialsPage })),
);
const TestCatalogPage = lazyWithRetry(() =>
  import('./pages/TestCatalogPage').then((m) => ({ default: m.TestCatalogPage })),
);
const TestInstructionsPage = lazyWithRetry(() =>
  import('./pages/TestInstructionsPage').then((m) => ({ default: m.TestInstructionsPage })),
);
const TestResultPage = lazyWithRetry(() =>
  import('./pages/TestResultPage').then((m) => ({ default: m.TestResultPage })),
);
const VerifyEmailPage = lazyWithRetry(() =>
  import('./pages/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })),
);

function GuidanceAliasRedirect() {
  const location = useLocation();
  return <Navigate to={`/admission-guidance${location.search}`} replace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AppProvider>
          <BrowserRouter>
            <CelebrationOverlayHost />
            <Suspense fallback={<RouteLoadingSkeleton />}>
              <Routes>
                {/* Root: Public Landing Page for guests; redirects to /dashboard for logged-in students */}
                <Route
                  path="/"
                  element={<HomeRoute publicElement={<LandingPage />} />}
                />

                {/* Guest Authentication Routes */}
                <Route
                  path="/register"
                  element={
                    <GuestOnlyRoute>
                      <RegisterPage />
                    </GuestOnlyRoute>
                  }
                />
                <Route
                  path="/login"
                  element={
                    <GuestOnlyRoute>
                      <LoginPage />
                    </GuestOnlyRoute>
                  }
                />

                {/* Branded Email Verification & Action Handler Routes */}
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/auth/action" element={<VerifyEmailPage />} />

                {/* Public University Info & Announcements */}
                <Route path="/announcements" element={<AnnouncementsPage />} />
                <Route path="/announcements/:id" element={<AnnouncementsPage />} />
                <Route path="/official-sau" element={<OfficialSauPage />} />

                {/* Private Student Admission Guidance, Mentor & Merit Calculator Routes */}
                <Route
                  path="/admission-guidance"
                  element={
                    <RequireStudentAuth>
                      <AdmissionGuidancePage />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/guidance"
                  element={
                    <RequireStudentAuth>
                      <GuidanceAliasRedirect />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/guidance/*"
                  element={
                    <RequireStudentAuth>
                      <GuidanceAliasRedirect />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/mentor"
                  element={
                    <RequireStudentAuth>
                      <GuidanceAliasRedirect />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/chatbot"
                  element={
                    <RequireStudentAuth>
                      <GuidanceAliasRedirect />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/aggregate-calculator"
                  element={
                    <RequireStudentAuth>
                      <AggregateCalculatorPage />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/mock-test"
                  element={
                    <RequireStudentAuth>
                      <Navigate to="/mock-tests" replace />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/practice"
                  element={
                    <RequireStudentAuth>
                      <Navigate to="/mock-tests" replace />
                    </RequireStudentAuth>
                  }
                />

                {/* Private Student Dashboard & Study Routes */}
                <Route
                  path="/dashboard"
                  element={
                    <RequireStudentAuth>
                      <HomePage />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/about"
                  element={
                    <RequireStudentAuth>
                      <AboutPage />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/mock-tests"
                  element={
                    <RequireStudentAuth>
                      <TestCatalogPage kind="mock" />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/past-papers"
                  element={
                    <RequireStudentAuth>
                      <TestCatalogPage kind="past_paper" />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/past-papers/:id"
                  element={
                    <RequireStudentAuth>
                      <PastPaperDetailsPage />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/expected-papers"
                  element={
                    <RequireStudentAuth>
                      <TestCatalogPage kind="expected_paper" />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/notes"
                  element={
                    <RequireStudentAuth>
                      <StudyMaterialsPage viewMode="entry" />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/notes/library"
                  element={
                    <RequireStudentAuth>
                      <StudyMaterialsPage viewMode="library" />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/notes/library/:subjectId"
                  element={
                    <RequireStudentAuth>
                      <StudyMaterialsPage viewMode="library" />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/notes/:subjectId"
                  element={
                    <RequireStudentAuth>
                      <StudyMaterialsPage viewMode="library" />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/notes/:subjectId/:topicId"
                  element={
                    <RequireStudentAuth>
                      <StudyMaterialsPage viewMode="library" />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/test/:id/instructions"
                  element={
                    <RequireStudentAuth>
                      <TestInstructionsPage />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/test/:id/live"
                  element={
                    <RequireStudentAuth>
                      <LiveTestPage />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/results/:attemptId"
                  element={
                    <RequireStudentAuth>
                      <TestResultPage />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/my-results"
                  element={
                    <RequireStudentAuth>
                      <MyResultsPage />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <RequireStudentAuth>
                      <ProfilePage />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <RequireStudentAuth>
                      <SettingsPage />
                    </RequireStudentAuth>
                  }
                />
                <Route
                  path="/settings/:section"
                  element={
                    <RequireStudentAuth>
                      <SettingsPage />
                    </RequireStudentAuth>
                  }
                />

                {/* Strictly Restricted Admin Routes */}
                <Route path="/admin" element={<AdminDashboardPage initialTab="overview" />} />
                <Route path="/admin/mcq-upload" element={<AdminDashboardPage initialTab="mcq_upload" />} />
                <Route path="/admin/notes" element={<AdminDashboardPage initialTab="notes" />} />
                <Route path="/admin/celebrations" element={<AdminDashboardPage initialTab="celebrations" />} />
                <Route path="/admin/*" element={<AdminDashboardPage initialTab="overview" />} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AppProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

