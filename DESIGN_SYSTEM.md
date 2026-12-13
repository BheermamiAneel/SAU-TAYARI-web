# SAU TAYARI — DESIGN SYSTEM & PERMANENT DESIGN LOCK

## 1. Brand Identity
- **Website Name**: SAU TAYARI
- **Tagline**: Your SAU Entry Test Preparation Partner
- **Slogan**: Prepare Smart. Achieve More.
- **Official Independence Disclaimer**: SAU Tayari is an independent student preparation platform for Sindh Agriculture University (SAU), Tandojam entry test aspirants. It is not the official website of Sindh Agriculture University.
- **Primary Brand Logo**: Exclusive original SAU Tayari logo rendered in the navbar, student header, drawer, login page, registration page, settings/about screen, and public footer. Proportions must never be distorted or replaced with the official SAU emblem.

## 2. Visual Design Philosophy
- **Mobile-First Academic Clarity**: Clean cream surfaces (`#FFF8EF`), crisp white elevated cards (`#FFFFFF`), high-contrast typography, generous `44px+` touch targets, and purposeful SAU academic colors (Maroon, Agri Green, Warm Gold).
- **Zero Mobile OS Spoofing**: No fake mobile clock (`9:41`), Wi-Fi, signal, or battery chrome may ever appear in the web application UI.
- **Zero Mock Data**: Every statistic card, test count, past paper count, result summary, and announcement list renders strictly from live Firebase Firestore / Firebase Auth state.

## 3. Color Palette
| Token | Hex | Usage |
| --- | --- | --- |
| Primary Maroon | `#7B1E2B` | Hero curve base, header bars (`Quick Actions`, `Latest Announcement`), primary CTAs, active chips & bottom nav highlight |
| Maroon Hover / Dark | `#5E1520` / `#5A2127` | Primary button hover states, drawer header gradient, footer depth |
| Agri Green | `#087443` / `#1F5E3B` | Curved banner outer border sweep, Past Papers accents, success badges (`Published`, `Available`, `Passed`, `Verified`) |
| Warm Gold | `#F5B51F` | Hero highlight text, `Start Preparation ->` CTA button, curved gold accent line, underline accent, `My Results` highlights |
| Soft Cream Canvas | `#FFF8EF` | Primary authenticated student page background & soft surface containers |
| Public Cream Canvas | `#FAF9F6` | Public marketing/auth shell surface |
| Card White | `#FFFFFF` | Elevated cards, search bar container, lists, dialogs |
| Hairline Warm Border | `#EAE2D3` | Crisp 1px card and divider borders |
| Primary Ink | `#252525` | High-contrast body copy and headings |
| Alert Red | `#C81E2B` | `Important` badges, notification counters, `-1` incorrect indicators, Logout text |

## 4. Typography
- **Display Font**: `Fraunces` (editorial academic authority on hero headlines, section titles, card titles, stat numbers alongside mono).
- **UI & Body Font**: `DM Sans` (crisp mobile legibility, buttons, labels, metadata).
- **Tabular / Score Font**: `JetBrains Mono` with `.tabular-nums` on counts, scores, percentages, timers, and dates.

## 5. Header Design Specification
- **Public Marketing Header** (`/`, `/login`, `/register` links): SAU Tayari logo + name, desktop links (`Home`, `What You Get`, `Features`, `About Us`), `Login` + `Start Free` CTAs.
- **Authenticated Student Header** (`AppShell.tsx`):
  - Left: Hamburger drawer icon (`Menu`), SAU Tayari logo, `SAU Tayari` title, `Prepare Smart. Achieve More.` tagline.
  - Center (Desktop): `Home`, `Mock Tests`, `Results`, `Past Papers`, `Settings`.
  - Right: Notification bell icon with live unread badge -> Notification feed panel; Student circular initials avatar + small dropdown chevron (`My Profile`, `Account Settings`, conditional `Admin Dashboard` for `aneelbheermani@gmail.com` only, `Logout`).

## 6. Hero Banner System (`CurvedHeroBanner`)
- Rounded `rounded-3xl` banner with SAU maroon/gold/green layered SVG curve on the left and clean SAU Tandojam campus image (`sau_campus_hero_1795102125838.jpg`) on the right (`Student Home`, `Mock Tests`, `Past Papers`), or academic green/gold curve sweep without photo (`Results`, `Settings`).
- Student Home hero includes optional location badge (`Sindh Agriculture University, Tandojam`), `Start Preparation ->` pill button, and interactive 3-dot slide selector.

## 7. Card System & Spacing
- White rounded cards (`rounded-2xl`), `1px solid #EAE2D3`, soft `shadow-xs`, hover border `#C9A45C`.
- Consistent horizontal padding (`px-3.5 sm:px-6`), bottom clearance above mobile fixed bar (`pb-24 lg:pb-10`), `44px` minimum tap target height on interactive controls.

## 8. Button Styles
- **Primary Maroon CTA**: `bg-[#7B1E2B] hover:bg-[#5E1520] text-white` (`rounded-full` on test cards, `rounded-xl`/`rounded-2xl` inside forms and dialogs).
- **Hero Gold CTA**: `bg-[#F5B51F] hover:bg-[#E0A526] text-[#252525] font-semibold rounded-full`.
- **Secondary Green Action**: `bg-[#087443] text-white` or tinted `#E5F1E9` footer CTA.
- **Neutral / Back Button**: `bg-white border border-[#EAE2D3] text-[#7B1E2B] hover:bg-[#FAF6EE] rounded-xl`.

## 9. Search Bar & Filter Chips
- **Search Input**: White `rounded-2xl` bar (`min-h-[46px]`) with leading `Search` icon and clear contextual placeholder (`Search tests, chapters...` / `Search papers by title, year, subject...`).
- **Mock Tests Filter Chips**: Horizontally scrollable row with `All Tests` (active `#7B1E2B`) plus dynamic Firestore categories.
- **Past Papers Filters**: Year chips (`All Years` + sorted descending years) and subject chips (`All Subjects` + dynamic categories), plus a contextual `Clear Filters` reset control whenever filters are active.

## 10. Bottom Navigation Specification
- Fixed mobile bottom navigation (`lg:hidden fixed bottom-0 inset-x-0 h-16`) with 5 equal tabs:
  1. `Home` -> `/dashboard` (`Home` icon)
  2. `Mock Tests` -> `/mock-tests` (`ClipboardCheck` icon)
  3. `Results` -> `/my-results` (`BarChart3` icon)
  4. `Past Papers` -> `/past-papers` (`BookOpen` icon)
  5. `Settings` -> `/settings` (`Settings` icon)
- Active state shows maroon icon + bold maroon label + rounded bottom indicator bar.

## 11. Drawer & Dropdown Behavior
- **Slide-out Left Drawer**: Maroon brand header + student summary card + 7 primary entries (`Home`, `Mock Tests`, `Results`, `Past Papers`, `Settings`, `My Profile`, `Logout`) + secondary links (`Student Dashboard`, `Announcements`, `Official SAU Links`) + admin-only `Admin Dashboard` link when verified admin is signed in.
- **Notification Bell Popover**: Displays verified-email reminder (if unverified) and real Firestore announcements respecting user's notification toggles; clicking a notice navigates directly to `/announcements/:id`.
- **Profile Dropdown**: Displays full name, email, `My Profile`, `Account Settings`, conditional `Admin Dashboard`, and `Logout` (opening a safe confirmation dialog before signing out to `/`).

## 12. Inner Screen Patterns
- Every inner view provides a clean top `<ArrowLeft>` Back control and full real Firebase workflow:
  - `/announcements` & `/announcements/:id` -> Full announcement details, deadlines, instructions, official portal links.
  - `/past-papers/:id` -> Paper year, MCQ count, duration, availability, `Start / Attempt Paper`.
  - `/test/:id/instructions` -> Marking rules (`+1` / `-1` / `0`), question count, timer, `Start Test`.
  - `/test/:id/live` -> Focused single-question interface, live countdown timer, Question Palette, local-first answer draft saving, confirmation modal.
  - `/results/:attemptId` -> Full scorecard summary, Breakdown cards, Question-by-Question review, `Download Result PDF`.
  - `/settings/:section` -> `My Profile` (with email verification actions), `Edit Personal Information` (`Save Changes`/`Cancel`), `Change Password` (Firebase reauth + validation), `Notifications` (only implemented real toggles), `Privacy & Security` (clear saved browser drafts), `About SAU Tayari` (version, motto, disclaimer, SAU links).

## 13. Iconography System
- Strictly `lucide-react` outline icons sized `16px–24px` with consistent `strokeWidth` (`2` default, `2.4` active tab). Never use emoji placeholders or raw ASCII glyphs in UI buttons.

## 14. Anti-Regression Rules (Permanent Design Lock)
1. Never add fake mobile OS status bars (`9:41`, battery, signal, Wi-Fi).
2. Never add hardcoded mock counts, mock scores, or localStorage auth bypasses.
3. Never replace the SAU Tayari brand logo with the official SAU emblem.
4. Never route authenticated `/dashboard` back to legacy unapproved card grids; always render Reference B Home.
5. Keep `/`, `/login`, and `/register` aligned to References A and D; keep `/dashboard` aligned to Reference B; keep `/mock-tests` aligned to Reference C.
6. Keep `projectId: "nodal-quasar-n8f9p"`, Spark-plan query pagination, and `aneelbheermani@gmail.com` admin-only enforcement intact.

## 15. Protected Reference Layouts
- **Reference A (Public Landing Page)**: `src/pages/LandingPage.tsx` + `src/components/PublicMarketingShell.tsx`
- **Reference B (Student Home Dashboard)**: `src/pages/HomePage.tsx` rendered on `/dashboard`
- **Reference C (Mock Tests & Past Papers)**: `src/pages/TestCatalogPage.tsx`
- **Reference D (Login & Registration)**: `src/pages/LoginPage.tsx` & `src/pages/RegisterPage.tsx`
