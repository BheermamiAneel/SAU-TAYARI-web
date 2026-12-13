import React from 'react';
import { AppShell } from './AppShell';

interface StudentShellProps {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function StudentShell({ children }: StudentShellProps) {
  return (
    <AppShell showFooter={false}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6">{children}</div>
    </AppShell>
  );
}
