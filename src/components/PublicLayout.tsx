import React from 'react';
import { useApp } from '../context/AppContext';
import { isActiveAuthenticatedStudent } from '../shared/authSync';
import { AppShell } from './AppShell';
import { PublicMarketingShell } from './PublicMarketingShell';

interface PublicLayoutProps {
  children: React.ReactNode;
  showFooter?: boolean;
}

export function PublicLayout({ children, showFooter = true }: PublicLayoutProps) {
  const { user } = useApp();

  if (isActiveAuthenticatedStudent(user)) {
    return <AppShell showFooter={showFooter}>{children}</AppShell>;
  }

  return <PublicMarketingShell showFooter={showFooter}>{children}</PublicMarketingShell>;
}

