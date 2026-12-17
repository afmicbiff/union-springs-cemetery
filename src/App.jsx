import './App.css'
import React, { Suspense } from 'react';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import VisualEditAgent from '@/lib/VisualEditAgent'
import NavigationTracker from '@/lib/NavigationTracker'
import AppIssueReporter from '@/components/monitoring/AppIssueReporter';
import ChunkErrorBoundary from '@/components/ChunkErrorBoundary';
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import { isAdminRole } from '@/Layout';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import Donate from '@/pages/Donate';
import DonationConfirmation from '@/pages/DonationConfirmation';
import DonationHistory from '@/pages/DonationHistory';
import Unsubscribe from '@/pages/Unsubscribe';
import lazyWithRetry from '@/lib/lazyWithRetry';
import { clearModuleReloadFlags } from '@/lib/lazyWithRetry';

const ScaleReadiness = lazyWithRetry(() => import('./pages/ScaleReadiness'), 'ScaleReadiness');




const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : () => null;

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const RouteLoader = () => (
  <div className="fixed inset-0 flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
  </div>
);

const AuthenticatedApp = () => {
  const { user, isLoadingAuth, isLoadingPublicSettings, authError, isAuthenticated, navigateToLogin } = useAuth();
  const staffAccess = isAuthenticated && isAdminRole(user?.role);
  const staffPages = ['Reports', 'SecurityDashboard', 'ImageManager'];

  // Clear module reload flags on successful mount — means the app loaded fine
  React.useEffect(() => { clearModuleReloadFlags(); }, []);

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/" element={
        <LayoutWrapper currentPageName={mainPageKey}>
          <Suspense fallback={<RouteLoader />}>
            <MainPage />
          </Suspense>
        </LayoutWrapper>
      } />
      {Object.entries(Pages).map(([path, Page]) => (
        <Route
          key={path}
          path={`/${path}`}
          element={
            staffPages.includes(path) && !staffAccess ? <Navigate to="/Admin" replace /> :
            <LayoutWrapper currentPageName={path}>
              <Suspense fallback={<RouteLoader />}>
                <Page />
              </Suspense>
            </LayoutWrapper>
          }
        />
      ))}

      <Route
        path="/ScaleReadiness"
        element={
          !staffAccess ? <Navigate to="/Admin" replace /> :
          <LayoutWrapper currentPageName="ScaleReadiness">
            <Suspense fallback={<RouteLoader />}>
              <ScaleReadiness />
            </Suspense>
          </LayoutWrapper>
        }
      />
      <Route path="/Donate" element={<LayoutWrapper currentPageName="Donate"><Donate /></LayoutWrapper>} />
      <Route path="/DonationConfirmation" element={<LayoutWrapper currentPageName="DonationConfirmation"><DonationConfirmation /></LayoutWrapper>} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <ChunkErrorBoundary>
      <AuthProvider>
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            <Routes>
              <Route path="/unsubscribe" element={<Unsubscribe />} />
              <Route path="/DonationHistory" element={<LayoutWrapper currentPageName="DonationHistory"><DonationHistory /></LayoutWrapper>} />
              <Route path="*" element={<>
                <NavigationTracker />
                <AppIssueReporter />
                <AuthenticatedApp />
              </>} />
            </Routes>
          </Router>
          <Toaster />
          <VisualEditAgent />
        </QueryClientProvider>
      </AuthProvider>
    </ChunkErrorBoundary>
  )
}

export default App