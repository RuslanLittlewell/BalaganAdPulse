import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Routes, Route, useLocation, useParams } from "react-router-dom";
import type { ModuleKey } from "@adpulse/access-policy";
import { DashboardPage } from "@/pages/dashboard/index.js";
import { ArchivePage } from "@/pages/archive/index.js";
import { ProjectsPage } from "@/pages/projects/index.js";
import { ReportsPage } from "@/pages/reports/index.js";
import { LoginPage } from "@/pages/login/index.js";
import { RegistrationConfirmPage, RegistrationPage } from "@/pages/registration/index.js";
import { TrialConfirmPage, TrialPage } from "@/pages/trial/index.js";
import { TrialEndedToast } from "@/features/tariff-status/index.js";
import { RequestResetPage, ResetPasswordPage } from "@/pages/password-reset/index.js";
import { TasksPage } from "@/pages/tasks/index.js";
import { CrmLayout, CrmPage, CrmRecordsPage } from "@/pages/crm/index.js";
import { OrganizationsPage } from "@/pages/organizations/index.js";
import { SuspendedPage } from "@/pages/suspended/index.js";
import { SharePage } from "@/pages/share/index.js";
import { AuthProvider, partnerHome, partnerSeesProjects, RequireAuth, SessionHeartbeat, useAuth } from "@/features/auth/index.js";
import { useAccountLanguage } from "@/features/account-language/index.js";
import { NavCollapseProvider } from "@/features/nav-collapse/index.js";
import { ProjectsSync } from "@/entities/project/index.js";
import { StaffSync } from "@/entities/membership/index.js";
import { AppShell } from "@/widgets/app-shell/index.js";
import { previewedProjectId, usePreviewMode } from "@/features/preview-mode/index.js";
import { AppHeader } from "@/widgets/app-header/index.js";
import { MainNav } from "@/widgets/main-nav/index.js";
import { PlatformHeader } from "@/widgets/platform-header/index.js";
import { OnboardingLayer } from "@/features/onboarding/index.js";
import { PlatformNav } from "@/widgets/platform-nav/index.js";
import { AlertsProvider, Loader, EmptyState } from "@/shared/ui/index.js";
import { createQueryClient, moduleKeyFromPathname, ROUTES } from "@/shared/lib/index.js";
import { t } from "@/shared/config/index.js";
import { TwoFactorSetupScreen, useTwoFactorStatus } from "@/features/two-factor/index.js";

const queryClient = createQueryClient();

function OrganizationArea() {
  const location = useLocation();
  const { modules, role, partner } = useAuth();
  const home = role === "PARTNER" && partner ? partnerHome(modules, partner) : ROUTES.dashboard;
  const { previewing } = usePreviewMode();
  const entitled = (module: ModuleKey, page: ReactNode) =>
    modules.includes(module) ? page : <Navigate to={home} replace />;
  return (
    <NavCollapseProvider>
      {role !== "PARTNER" ? <StaffSync /> : null}
      <ProjectsSync />
      <SessionHeartbeat />
      {role !== "PARTNER" ? <OnboardingLayer /> : null}
      <AppShell sidebar={<MainNav />} header={<AppHeader />} moduleKey={moduleKeyFromPathname(location.pathname)} preview={previewing && previewedProjectId(location.pathname) !== null}>
        <Routes location={location}>
          <Route path={ROUTES.dashboard} element={entitled("DASHBOARD", <DashboardPage />)} />
          <Route path={`${ROUTES.projects}/*`} element={role === "PARTNER" && !partnerSeesProjects(modules) ? <Navigate to={home} replace /> : <ProjectsPage />} />
          <Route path={ROUTES.tasks} element={entitled("TASKS", <TasksPage />)} />
          <Route path={ROUTES.crm} element={entitled("CRM", <CrmLayout />)}>
            <Route index element={<CrmPage />} />
            <Route path="companies" element={<CrmRecordsPage kind="companies" />} />
            <Route path="people" element={<CrmRecordsPage kind="people" />} />
          </Route>
          <Route path={`${ROUTES.reports}/*`} element={entitled("REPORTS", <ReportsPage />)} />
          <Route path={ROUTES.archive} element={role === "PARTNER" ? <Navigate to={home} replace /> : <ArchivePage />} />
          <Route path="/clients/*" element={<Navigate to={ROUTES.projects} replace />} />
          <Route path="/team" element={<Navigate to={home} replace />} />
        </Routes>
      </AppShell>
    </NavCollapseProvider>
  );
}

function PlatformArea() {
  const location = useLocation();
  return (
    <NavCollapseProvider>
      <SessionHeartbeat />
      <AppShell sidebar={<PlatformNav />} header={<PlatformHeader />} moduleKey={moduleKeyFromPathname(location.pathname)}>
        <Routes location={location}>
          <Route path={ROUTES.organizations} element={<OrganizationsPage />} />
          <Route path="*" element={<Navigate to={ROUTES.organizations} replace />} />
        </Routes>
      </AppShell>
    </NavCollapseProvider>
  );
}

function SignedIn() {
  const { user, platformAdmin, organization, sessionError, retrySession } = useAuth();
  const switchingLanguage = useAccountLanguage();
  if (!user || switchingLanguage) {
    if (!user && sessionError) return <EmptyState title={t("state.error.title")} actionLabel={t("state.retry")} onAction={retrySession} />;
    return (
      <div className="grid h-screen place-items-center bg-background">
        <Loader label={t("state.loading")} />
      </div>
    );
  }
  if (platformAdmin) return <PlatformArea />;
  if (organization?.status === "SUSPENDED") return <SuspendedPage />;
  return <EnrolledOrganizationArea />;
}

function EnrolledOrganizationArea() {
  const status = useTwoFactorStatus();
  if (status.isPending) {
    return (
      <div className="grid h-screen place-items-center bg-background">
        <Loader label={t("state.loading")} />
      </div>
    );
  }
  if (status.data?.required && !status.data.enabled) return <TwoFactorSetupScreen />;
  return <OrganizationArea />;
}

function Dashboard() {
  return (
    <RequireAuth>
      <SignedIn />
    </RequireAuth>
  );
}

function SharedLink() {
  const { token = "" } = useParams<{ token: string }>();
  return <SharePage key={token} token={token} />;
}

function SignedInApp() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<Navigate to="/login" replace />} />
        <Route path="/registration/confirm/:token" element={<RegistrationConfirmPage />} />
        <Route path="/registration/:code" element={<RegistrationPage />} />
        <Route path="/regustration/:code" element={<MisspeltRegistration />} />
        <Route path="/trial" element={<TrialPage />} />
        <Route path="/trial/confirm/:token" element={<TrialConfirmPage />} />
        <Route path="/password-reset" element={<RequestResetPage />} />
        <Route path="/password-reset/:token" element={<ResetPasswordPage />} />
        <Route path="/*" element={<Dashboard />} />
      </Routes>
    </AuthProvider>
  );
}

function MisspeltRegistration() {
  const { code = "" } = useParams<{ code: string }>();
  const { search } = useLocation();
  return <Navigate to={`/registration/${encodeURIComponent(code)}${search}`} replace />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AlertsProvider>
          <TrialEndedToast />
          <Routes>
            <Route path="/share/:token/*" element={<SharedLink />} />
            <Route path="/*" element={<SignedInApp />} />
          </Routes>
        </AlertsProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
