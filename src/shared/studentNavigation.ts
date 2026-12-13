export const SAU_LEARNING_INSIGHTS_URL =
  '/SAU%20Learning%20Insights/SAU_Tayari_Premium_Intelligence_Dashboard.html';

export type DrawerNavIconKey =
  | 'home'
  | 'mock_tests'
  | 'past_papers'
  | 'expected_papers'
  | 'study_materials'
  | 'learning_insights'
  | 'results'
  | 'about'
  | 'settings'
  | 'profile';

export interface DrawerNavItem {
  to: string;
  label: string;
  iconKey: DrawerNavIconKey;
  isStaticDocument?: boolean;
}

export function buildDrawerPrimaryItems(params: {
  activeStudent: boolean;
  hasUser: boolean;
}): DrawerNavItem[] {
  const { activeStudent, hasUser } = params;

  return [
    { to: '/dashboard', label: 'Home', iconKey: 'home' },
    { to: '/mock-tests', label: 'Mock Tests', iconKey: 'mock_tests' },
    { to: '/past-papers', label: 'Past Papers', iconKey: 'past_papers' },
    { to: '/expected-papers', label: 'Expected Papers', iconKey: 'expected_papers' },
    { to: '/notes', label: 'Study Materials', iconKey: 'study_materials' },
    ...(activeStudent
      ? [
          {
            to: SAU_LEARNING_INSIGHTS_URL,
            label: 'SAU Learning Insights',
            iconKey: 'learning_insights' as const,
            isStaticDocument: true,
          },
        ]
      : []),
    { to: '/my-results', label: 'Results', iconKey: 'results' },
    ...(activeStudent ? [{ to: '/about', label: 'About SAU Tayari', iconKey: 'about' as const }] : []),
    { to: '/settings', label: 'Settings', iconKey: 'settings' },
    { to: hasUser ? '/settings/profile' : '/login', label: 'My Profile', iconKey: 'profile' },
  ];
}
