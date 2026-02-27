# Legacy Connect

A white-label, multi-tenant networking platform for collegiate organizations. Provides a private, LinkedIn-style community with alumni engagement and fundraising tools.

## Architecture

- **Frontend**: React + TypeScript + Vite + Tailwind CSS + shadcn/ui + wouter (routing) + TanStack Query
- **Backend**: Express.js + TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Auth**: Passport.js with local strategy, session-based with connect-pg-simple

## Project Structure

```
client/src/
  App.tsx              - Main app with routing and auth gating
  components/
    app-sidebar.tsx    - Navigation sidebar with tier-based gating & chapter switcher
    theme-provider.tsx - Dark/light theme provider
    ui/                - shadcn component library
  hooks/
    use-auth.ts        - Authentication hooks (login/register/logout)
    use-tier.ts        - Tier access hook (canAccessEvents, canAccessGiving, isEnterprise, etc.)
  pages/
    landing.tsx        - Public landing page with features & pricing tiers
    login.tsx          - Login form
    register.tsx       - Registration form
    feed.tsx           - Threads/social feed with posts, likes, comments
    members.tsx        - Member directory with search/filter
    events.tsx         - Events with RSVP and creation (Professional+ tier)
    messages.tsx       - Direct messaging
    giving.tsx         - Donation/giving page (Professional+ tier)
    admin.tsx          - Super admin dashboard with tier & parent org management
    profile.tsx        - User profiles with edit capability
    enterprise.tsx     - Enterprise rollup dashboard (Enterprise tier only)
server/
  index.ts             - Express app setup
  auth.ts              - Passport auth config
  db.ts                - Database connection
  routes.ts            - API route handlers with tier gating middleware
  seed.ts              - Database seeding
  storage.ts           - Data access layer
shared/
  schema.ts            - Drizzle schema definitions
```

## Database Schema

- **organizations** - Multi-tenant org records with branding, tier, and parentOrganizationId for enterprise rollups
- **users** - User accounts with profiles, experience, socials
- **posts** - Feed posts with topics, likes
- **comments** - Post comments
- **events** - Events with RSVP tracking
- **messages** - Direct messages between users
- **donations** - Giving/donation records
- **userOrganizations** - Join table for enterprise multi-chapter memberships (userId, organizationId, role)

## Tier System

Three pricing tiers with server-enforced feature gating via `requireTier()` middleware:

| Feature | Basic ($49/mo) | Professional ($149/mo) | Enterprise ($399/mo) |
|---|---|---|---|
| Member Directory, DMs, Feed, Basic Analytics | ✅ | ✅ | ✅ |
| Event Calendar | ❌ | ✅ | ✅ |
| Giving Page & Donation Analytics | ❌ | ✅ | ✅ |
| Custom Branding (logo/colors) | ❌ | ✅ | ✅ |
| Multi-Chapter Rollups & Enterprise Dashboard | ❌ | ❌ | ✅ |
| API Access, Custom Domain, Priority Support | ❌ | ❌ | ✅ |

- **Backend**: `requireTier(minTier)` middleware checks org tier before allowing access to gated routes
- **Frontend**: `useTierAccess()` hook provides `canAccessEvents()`, `canAccessGiving()`, `canAccessBranding()`, `isEnterprise()` helpers
- **Sidebar**: Nav items hidden for gated features; upgrade prompts shown on gated pages
- **Super Admin**: Can change org tiers and set parent organizations via admin dashboard

## Enterprise Multi-Chapter

- Organizations can have a `parentOrganizationId` linking child chapters to a parent enterprise org
- Enterprise dashboard (`/enterprise`) shows rollup analytics across all child chapters
- Chapter switcher in sidebar allows enterprise users to switch active chapter context
- `userOrganizations` join table tracks multi-chapter memberships
- API: `/api/organizations/:orgId/children`, `/api/organizations/:orgId/rollup/analytics`, `/api/users/switch-chapter`

## Key Features

1. **Multi-tenant**: Organizations with custom branding; admin (president) can update chapter name and upload logo via sidebar header (Professional+ tier)
2. **Auth**: Session-based login/register
3. **Threads Feed**: Social wall with topics, likes, comments; image attachments (up to 4 per post, uploaded to /uploads/posts/); emoji picker for post composition; chapter admins can bulk-delete all posts (clean slate)
4. **Member Directory**: Search, filter by status, grid/list view; segmented into Collegiate Members & Alumni Professionals sections; alumni officers labeled "Past [Role]"
5. **Events**: Create events, RSVP, virtual meeting support; chapter admins can bulk-delete all events (Professional+ tier)
6. **Direct Messages**: Real-time messaging between members
7. **Giving Page**: Alumni-only access (hidden from sidebar, route-guarded, and API-protected for non-alumni); donations with recurring support, analytics; configurable annual goal amount and calendar/fiscal year basis (Professional+ tier)
8. **Pro Profiles**: Work history (add/edit/delete), mentorship toggle, social links, graduation year; resume upload (PDF, max 10MB) with view/replace/delete; back button for navigation; alumni officer badges show "Past [Role]"; professional headshot upload (JPEG/PNG/WebP/GIF, max 5MB) displayed across all views
9. **Dark Mode**: Full theme toggle support
10. **Super Admin Dashboard**: Platform-wide oversight for users with `super_admin` role
    - **Analytics tab**: Global stats (users, orgs, posts, donations, events, revenue) + per-org breakdown with tier badges
    - **Users tab**: Search/filter users; change role, status, or organization; delete users with confirmation dialog
    - **Organizations tab**: Overview of each org with member/post/event/donation counts, revenue; tier change dropdown; parent org assignment
    - Access control: sidebar link + `/admin` route only visible to `super_admin` role; API routes protected by `requireSuperAdmin` middleware; admin query cache cleared on logout
    - Safety: cannot delete own account, cannot remove/demote the last super admin
11. **Enterprise Dashboard**: Rollup analytics across all child chapters with aggregate stats

## User Roles

- `super_admin` - Platform-wide access, user management, analytics, tier management
- `president` - Org admin, can edit org name/logo (if tier allows branding)
- `vice_president`, `treasurer` - Officer roles
- `member` - Standard member (default)

## Demo Credentials

- Super Admin: `admin` / `password123`
- Chapter President: `jthompson` / `password123`
- Other seeded users: `mwilliams`, `dchen`, `arobinson`, `mgarcia` (all use `password123`)
