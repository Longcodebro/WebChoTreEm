import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './core/auth-context';
import { AdultLoginPage } from './pages/AdultLoginPage';
import { AdminPortalPage } from './pages/AdminPortalPage';
import { ChildJoinPage } from './pages/ChildJoinPage';
import { GamePlayPage } from './pages/GamePlayPage';
import { JourneyLogPage } from './pages/JourneyLogPage';
import { PlayHubPage } from './pages/PlayHubPage';
import { QuestionBankPage } from './pages/QuestionBankPage';

function RequireChildOrChildMode({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) return <Navigate to="/play/join" replace />;
  if (user.role !== 'CHILD' && !user.isChildModeLocked) {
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
  roles: Array<'ADMIN' | 'TEACHER' | 'PARENT'>;
  children: React.ReactNode;
}) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  // Nếu đang khóa Góc của bé -> giữ chặt trong /play, không cho quay lại Dashboard
  if (user.isChildModeLocked || user.role === 'CHILD') {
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
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/play/join" replace />} />
          <Route path="/login" element={<AdultLoginPage />} />
          <Route path="/play/join" element={<ChildJoinPage />} />

          <Route
            path="/play"
            element={
              <RequireChildOrChildMode>
                <PlayHubPage />
              </RequireChildOrChildMode>
            }
          />
          <Route
            path="/play/game/:assignmentId"
            element={
              <RequireChildOrChildMode>
                <GamePlayPage />
              </RequireChildOrChildMode>
            }
          />

          <Route
            path="/dashboard/journey"
            element={
              <RequireAdultRole roles={['TEACHER', 'PARENT']}>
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
          <Route path="*" element={<Navigate to="/play/join" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
