const prefetchedRoutes = new Set<string>();

const routeImporters: Record<string, () => Promise<unknown>> = {
  '/login': () => import('../pages/LoginPage'),
  '/register': () => import('../pages/RegisterPage'),
  '/announcements': () => import('../pages/AnnouncementsPage'),
  '/admission-guidance': () => import('../pages/AdmissionGuidancePage'),
  '/aggregate-calculator': () => import('../pages/AggregateCalculatorPage'),
  '/official-sau': () => import('../pages/OfficialSauPage'),
  '/dashboard': () => import('../pages/HomePage'),
  '/about': () => import('../pages/AboutPage'),
  '/mock-tests': () => import('../pages/TestCatalogPage'),
  '/past-papers': () => import('../pages/TestCatalogPage'),
  '/expected-papers': () => import('../pages/TestCatalogPage'),
  '/notes': () => import('../pages/StudyMaterialsPage'),
  '/my-results': () => import('../pages/MyResultsPage'),
  '/settings': () => import('../pages/SettingsPage'),
  '/profile': () => import('../pages/ProfilePage'),
  '/admin': () => import('../pages/AdminDashboardPage'),
};

export function prefetchRoute(path: string): void {
  const normalized = path.split('?')[0].split('#')[0];
  const base = normalized.startsWith('/notes/')
    ? '/notes'
    : normalized.startsWith('/settings/')
      ? '/settings'
      : normalized.startsWith('/announcements/')
        ? '/announcements'
        : normalized.startsWith('/admin/')
          ? '/admin'
          : normalized.startsWith('/past-papers/')
            ? '/past-papers'
            : normalized;

  if (prefetchedRoutes.has(base)) return;
  const loader = routeImporters[base];
  if (!loader) return;
  prefetchedRoutes.add(base);
  void loader().catch(() => {
    prefetchedRoutes.delete(base);
  });
}
