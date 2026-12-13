# CHANGELOG

## Student Mobile UI Restoration, Inner Screens & Permanent Design Lock

### Added
- `DESIGN_SYSTEM.md` documenting all 15 visual, structural, and anti-regression specifications for SAU Tayari (References A, B, C, and D).
- `CHANGELOG.md` recording UI restoration, inner routing, and Firebase Spark preservation details.
- Dedicated Announcement Details screen at `/announcements/:id` (`src/pages/AnnouncementsPage.tsx`) featuring a Back button, category & importance badges, deadline/entry test dates, campus image, full instructions, and official SAU portal links.

### Changed
- **Student Home Dashboard (`/dashboard`)**: Restored Reference B layout (`src/pages/HomePage.tsx`) as the `/dashboard` target (`src/App.tsx`), featuring the curved maroon/gold/green SAU campus hero banner, 4 real-data overview stat cards, Quick Actions bar, clickable Latest Announcement card linking directly to `/announcements/:id`, Official SAU Links, and fixed 5-item bottom navigation.
- **Mock Tests & Past Papers (`src/pages/TestCatalogPage.tsx`, `src/utils/mobileStats.ts`)**:
  - Mock Tests filter chips display `All Tests` plus real Firestore categories cleanly without hardcoded preset chips.
  - Added contextual `Clear Filters` button whenever search or category/year filters are active on Mock Tests and Past Papers.
- **My Results (`src/pages/MyResultsPage.tsx`)**: Enforced newest-first sorting of test attempts and aligned empty-state messaging (`"No test attempts yet"` / `"Start your first mock test to see your performance here."`).
- **Settings & Navigation (`src/pages/SettingsPage.tsx`, `src/components/AppShell.tsx`, `src/components/CurvedHeroBanner.tsx`)**:
  - Updated Settings hero heading to `Settings`, added `Version 1.0.0` and platform tagline metadata to `About SAU Tayari`.
  - Updated slide-out drawer item label to `My Profile` and linked bell notifications directly to `/announcements/:id`.
  - Harmonized core student palette tokens (`#7B1E2B` maroon, `#087443` agri green, `#F5B51F` warm gold, `#FFF8EF` soft cream).

### Preserved
- Public Landing Page (Reference A), Login & Registration pages (Reference D), and Firebase config (`projectId: "nodal-quasar-n8f9p"`, database `ai-studio-sautayari-5c764d3b-6a0e-4b1b-aa52-d8b2b1114ed7`), Spark-plan pagination/queries, and verified-email admin restriction (`aneelbheermani@gmail.com`) remain intact.
