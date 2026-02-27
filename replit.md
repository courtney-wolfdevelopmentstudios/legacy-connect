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
    app-sidebar.tsx    - Navigation sidebar
    theme-provider.tsx - Dark/light theme provider
    ui/                - shadcn component library
  hooks/
    use-auth.ts        - Authentication hooks (login/register/logout)
  pages/
    landing.tsx        - Public landing page with features & pricing
    login.tsx          - Login form
    register.tsx       - Registration form
    feed.tsx           - Threads/social feed with posts, likes, comments
    members.tsx        - Member directory with search/filter
    events.tsx         - Events with RSVP and creation
    messages.tsx       - Direct messaging
    giving.tsx         - Donation/giving page
    admin.tsx          - Super admin dashboard
    profile.tsx        - User profiles with edit capability
server/
  index.ts             - Express app setup
  auth.ts              - Passport auth config
  db.ts                - Database connection
  routes.ts            - API route handlers
  seed.ts              - Database seeding
  storage.ts           - Data access layer
shared/
  schema.ts            - Drizzle schema definitions
```

## Database Schema

- **organizations** - Multi-tenant org records with branding
- **users** - User accounts with profiles, experience, socials
- **posts** - Feed posts with topics, likes
- **comments** - Post comments
- **events** - Events with RSVP tracking
- **messages** - Direct messages between users
- **donations** - Giving/donation records

## Key Features

1. **Multi-tenant**: Organizations with custom branding; admin (president) can update chapter name and upload logo via sidebar header
2. **Auth**: Session-based login/register
3. **Threads Feed**: Social wall with topics, likes, comments; image attachments (up to 4 per post, uploaded to /uploads/posts/); emoji picker for post composition; chapter admins can bulk-delete all posts (clean slate)
4. **Member Directory**: Search, filter by status, grid/list view; segmented into Collegiate Members & Alumni Professionals sections; alumni officers labeled "Past [Role]"
5. **Events**: Create events, RSVP, virtual meeting support; chapter admins can bulk-delete all events (clean slate)
6. **Direct Messages**: Real-time messaging between members
7. **Giving Page**: Alumni-only access (hidden from sidebar, route-guarded, and API-protected for non-alumni); donations with recurring support, analytics; configurable annual goal amount and calendar/fiscal year basis with custom fiscal year date inputs
8. **Pro Profiles**: Work history (add/edit/delete), mentorship toggle, social links, graduation year; resume upload (PDF, max 10MB) with view/replace/delete; back button for navigation; alumni officer badges show "Past [Role]"; professional headshot upload (JPEG/PNG/WebP/GIF, max 5MB) displayed across all views
9. **Dark Mode**: Full theme toggle support
10. **Super Admin Dashboard**: Platform-wide oversight for users with `super_admin` role
    - **Analytics tab**: Global stats (users, orgs, posts, donations, events, revenue) + per-org breakdown
    - **Users tab**: Search/filter users; change role, status, or organization; delete users with confirmation dialog
    - **Organizations tab**: Overview of each org with member/post/event/donation counts and revenue
    - Access control: sidebar link + `/admin` route only visible to `super_admin` role; API routes protected by `requireSuperAdmin` middleware; admin query cache cleared on logout
    - Safety: cannot delete own account, cannot remove/demote the last super admin

## User Roles

- `super_admin` - Platform-wide access, user management, analytics
- `president` - Org admin, can edit org name/logo
- `vice_president`, `treasurer` - Officer roles
- `member` - Standard member (default)

## Demo Credentials

- Super Admin: `admin` / `password123`
- Chapter President: `jthompson` / `password123`
- Other seeded users: `mwilliams`, `dchen`, `arobinson`, `mgarcia` (all use `password123`)
