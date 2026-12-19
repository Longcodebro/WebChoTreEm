import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './core/auth-context';
import { ChildSettingsProvider } from './core/child-settings-context';
import { AdultLoginPage } from './pages/AdultLoginPage';
import { AdminPortalPage } from './pages/AdminPortalPage';
import { ChildJourneyPage } from './pages/ChildJourneyPage';
import { ChildSettingsPage } from './pages/ChildSettingsPage';
import { GamePlayPage } from './pages/GamePlayPage';
import { JourneyLogPage } from './pages/JourneyLogPage';
import { PlayHubPage } from './pages/PlayHubPage';
import { QuestionBankPage } from './pages/QuestionBankPage';

function RequireChildRole({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  if (user.role !== 'CHILD') {
    return (
      <Navigate to={user.role === 'ADMIN' ? '/dashboard/admin' : '/dashboard/journey'} replace />
    );
  }
  return <>{children}</>;
}

function RequireAdultRole({
  roles,
  children,
}: {
  roles: Array<'ADMIN' | 'TEACHER'>;
  children: React.ReactNode;
}) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  if (user.role === 'CHILD') {
    return <Navigate to="/play" replace />;
  }
  if (!roles.includes(user.role)) {
    return (
      <Navigate to={user.role === 'ADMIN' ? '/dashboard/admin' : '/dashboard/journey'} replace />
    );
  }
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <ChildSettingsProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<AdultLoginPage />} />
            <Route path="/play/join" element={<Navigate to="/login" replace />} />

            <Route
              path="/play"
              element={
                <RequireChildRole>
                  <PlayHubPage />
                </RequireChildRole>
              }
            />
            <Route
              path="/play/journey"
              element={
                <RequireChildRole>
                  <ChildJourneyPage />
                </RequireChildRole>
              }
            />
            <Route
              path="/play/settings"
              element={
                <RequireChildRole>
                  <ChildSettingsPage />
                </RequireChildRole>
              }
            />
            <Route
              path="/play/game/:assignmentId"
              element={
                <RequireChildRole>
                  <GamePlayPage />
                </RequireChildRole>
              }
            />

            <Route
              path="/dashboard/journey"
              element={
                <RequireAdultRole roles={['TEACHER']}>
                  <JourneyLogPage />
                </RequireAdultRole>
              }
            />
            <Route
              path="/dashboard/questions"
              element={
                <RequireAdultRole roles={['TEACHER']}>
                  <QuestionBankPage />
                </RequireAdultRole>
              }
            />
            <Route
              path="/dashboard/admin"
              element={
                <RequireAdultRole roles={['ADMIN']}>
                  <AdminPortalPage />
                </RequireAdultRole>
              }
            />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </BrowserRouter>
      </ChildSettingsProvider>
    </AuthProvider>
  );
}
