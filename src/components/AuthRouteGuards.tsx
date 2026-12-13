import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import {
  buildLoginRedirectUrl,
  clearPendingAuthRedirect,
  extractStateFromPath,
  persistPendingAuthRedirect,
  resolvePostAuthDestination,
} from '../shared/authRedirect';
import { isActiveAuthenticatedStudent } from '../shared/authSync';
import { BrandLogo } from './BrandLogo';

function SessionCheckScreen({ message = 'Checking your session...' }: { message?: string }) {
  return (
    <div className="min-h-screen bg-[#FFF8EF] dark:bg-[#111214] flex flex-col items-center justify-center p-6 text-center space-y-4">
      <BrandLogo />
      <div className="flex items-center gap-2.5 text-sm font-medium text-[#7B1E2B] dark:text-[#F5C16C]">
        <span className="w-4 h-4 rounded-full border-2 border-[#7B1E2B]/30 dark:border-[#F5C16C]/30 border-t-[#7B1E2B] dark:border-t-[#F5C16C] animate-spin" />
        <span>{message}</span>
      </div>
    </div>
  );
}

/**
 * Root `/` route:
 * - Waits cleanly for Firebase auth state to resolve (no flicker).
 * - Logged-in active users are directed to their private student dashboard.
 * - Logged-out visitors see the public landing page.
 */
export function HomeRoute({ publicElement }: { publicElement: React.ReactNode }) {
  const { user, authReady } = useApp();

  if (!authReady) {
    return <SessionCheckScreen />;
  }

  if (isActiveAuthenticatedStudent(user)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{publicElement}</>;
}

/**
 * `/login` and `/register`:
 * - Already authenticated active users go to their validated return-to destination
 *   or default Admin / Student Dashboard instead of re-logging in.
 */
export function GuestOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, authReady } = useApp();
  const location = useLocation();
  const activeUser = isActiveAuthenticatedStudent(user);

  const destination = activeUser
    ? resolvePostAuthDestination({
        search: location.search,
        stateFrom: extractStateFromPath(location.state),
        allowAdmin: isAdmin,
      })
    : null;

  useEffect(() => {
    if (authReady && activeUser) {
      clearPendingAuthRedirect();
    }
  }, [authReady, activeUser]);

  if (!authReady) {
    return <SessionCheckScreen />;
  }

  if (activeUser && destination) {
    return <Navigate to={destination} replace />;
  }

  return <>{children}</>;
}

/**
 * Private student routes:
 * - Waits cleanly for Firebase authReady.
 * - Blocks unauthenticated and suspended access completely and redirects to `/login`
 *   preserving the original pathname, query parameters, and hash safely.
 */
export function RequireStudentAuth({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useApp();
  const location = useLocation();
  const authorized = isActiveAuthenticatedStudent(user);
  const target = `${location.pathname}${location.search}${location.hash}`;

  useEffect(() => {
    if (authReady && !authorized) {
      persistPendingAuthRedirect(target);
    }
  }, [authReady, authorized, target]);

  if (!authReady) {
    return <SessionCheckScreen />;
  }

  if (!authorized) {
    return (
      <Navigate
        to={buildLoginRedirectUrl(target)}
        state={{ from: target }}
        replace
      />
    );
  }

  return <>{children}</>;
}
