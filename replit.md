# Legacy Connect

A white-label, multi-tenant networking platform for collegiate organizations. Provides a private, LinkedIn-style community with alumni engagement and fundraising tools.

## Architecture

- **Frontend**: React + TypeScript + Vite + Tailwind CSS + shadcn/ui + wouter (routing) + TanStack Query
- **Backend**: Express.js + TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Auth**: Passport.js with local strategy, session-based with connect-pg-simple
- **Session Security**: httpOnly + secure (production) cookies, 2-hour idle timeout with rolling refresh, double-submit CSRF protection, strong SESSION_SECRET required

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
    use-tier.ts        - Tier access hook (canAccessEvents, canAccessGiving, isEnterprise, activeOrgId, primaryOrgId, etc.)
  pages/
    landing.tsx        - Public landing page with features & pricing tiers
    login.tsx          - Login form
    register.tsx       - Registration form (invite code gating, pending approval state)
    join-requests.tsx  - Org admin join request management + invite links
    forgot-password.tsx - Forgot password form (email input)
    reset-password.tsx  - Reset password form (new password with token)
    feed.tsx           - Threads/social feed with posts, likes, comments
    members.tsx        - Member directory with search/filter
    events.tsx         - Events with RSVP and creation (Professional+ tier)
    messages.tsx       - Direct messaging
    giving.tsx         - Donation/giving page (Professional+ tier)
    org-settings.tsx   - Organization settings (admin-only: name, description, branding, invite link)
    support.tsx        - Tech support ticketing (admin-only)
    admin.tsx          - Super admin dashboard with tier & parent org management
    profile.tsx        - User profiles with edit capability
    enterprise.tsx     - Enterprise rollup dashboard (Enterprise tier only)
server/
  index.ts             - Express app setup
  auth.ts              - Passport auth config + forgot/reset password endpoints
  db.ts                - Database connection
  routes.ts            - API route handlers with tier gating middleware
  seed.ts              - Database seeding
  storage.ts           - Data access layer
  resend.ts            - Resend email client (Replit integration)
  email.ts             - Email service (welcome, password reset, donation receipt)
  rate-limit.ts        - Rate limiting middleware (auth, API, upload limits)
  validation.ts        - Zod validation schemas for all API endpoints
  csrf.ts              - CSRF protection middleware (double-submit cookie pattern)
  stripeClient.ts      - Stripe SDK client, credential fetching, StripeSync singleton
  webhookHandlers.ts   - Stripe webhook processing
shared/
  schema.ts            - Drizzle schema definitions
```

## Database Schema

- **organizations** - Multi-tenant org records with branding, tier, parentOrganizationId for enterprise rollups, inviteCode for join links
- **users** - User accounts with profiles, experience, socials, resetToken/resetTokenExpiry for password resets
- **posts** - Feed posts with topics, likes
- **comments** - Post comments
- **events** - Events with RSVP tracking
- **messages** - Direct messages between users
- **donations** - Giving/donation records
- **userOrganizations** - Join table for enterprise multi-chapter memberships (userId, organizationId, role)
- **joinRequests** - Membership requests: userId, organizationId, status (pending/approved/rejected), requestedAt, reviewedAt, reviewedBy
- **supportTickets** - Tech support tickets: submitterId, organizationId, subject, description, category, priority, status, adminNotes, createdAt, updatedAt, resolvedAt
- **userActivityLogs** - Login/activity tracking: userId, activityType (login), createdAt; indexed on user_id and created_at

## Access Levels (Role System)

Access levels are separate from position/title. The `role` field controls app permissions; the `title` field stores position (President, VP, etc.) for display only.

- `super_admin` - Platform-wide access, user management, analytics, tier management
- `admin` - Org-level admin, can edit org name/logo (if tier allows branding), bulk delete posts/events. Only alumni and current org leadership should be admins.
- `contributor` - Standard member (default for new users)

Position/title (e.g., "Chapter President", "Vice President", "Treasurer") is stored in the `title` field and displayed as badges in member cards and profiles. It has NO bearing on app permissions.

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
- **Frontend**: `useTierAccess()` hook provides `canAccessEvents()`, `canAccessGiving()`, `canAccessBranding()`, `isEnterprise()`, `activeOrgId`, `primaryOrgId` helpers
- **Sidebar**: Nav items hidden for gated features; upgrade prompts shown on gated pages
- **Super Admin**: Can change org tiers and set parent organizations via admin dashboard

## Enterprise Multi-Chapter

- Organizations can have a `parentOrganizationId` linking child chapters to a parent enterprise org
- Enterprise dashboard (`/enterprise`) shows rollup analytics across all child chapters (always uses primaryOrgId)
- Chapter switcher in sidebar lists parent org + child orgs (based on parent-child relationship, not user memberships)
- Switching chapters sets `activeOrganizationId` in session; `/api/auth/user` returns it; all content pages use `activeOrgId`
- Arrow buttons on enterprise dashboard chapter cards switch to that chapter and navigate to /feed
- API: `/api/organizations/:orgId/children`, `/api/organizations/:orgId/rollup/analytics`, `/api/users/switch-chapter`

## Key Features

1. **Multi-tenant**: Organizations with custom branding; admin can update chapter name and upload logo via sidebar header (Professional+ tier)
2. **Auth**: Session-based login/register with password reset flow (forgot-password → email → reset-password); hardened session security (httpOnly/secure cookies, 2-hour idle timeout with rolling refresh, CSRF double-submit cookie pattern, trust proxy in production)
12. **Transactional Emails** (Resend): Welcome email on registration, password reset emails, donation receipt emails (tax-deductible notice)
13. **Rate Limiting**: IP-based and user-based rate limiting on all API endpoints; stricter limits on auth endpoints (10 login/15min, 5 register/hr, 5 password-reset/15min); general API limit (100 req/min per user); upload limit (20/15min per user); returns 429 with Retry-After header
3. **Threads Feed**: Social wall with topics, likes, comments; image attachments (up to 4 per post, uploaded to /uploads/posts/); emoji picker for post composition; org admins can bulk-delete all posts (clean slate)
4. **Member Directory**: Search, filter by status, grid/list view; segmented into Collegiate Members & Alumni Professionals sections; leadership grouping based on title + admin role; alumni leadership titles prefixed with "Past"
5. **Events**: Create events, RSVP, virtual meeting support; org admins can bulk-delete all events (Professional+ tier)
6. **Direct Messages**: Real-time messaging between members
7. **Giving Page**: Alumni-only access (hidden from sidebar, route-guarded, and API-protected for non-alumni); donations with recurring support, analytics; configurable annual goal amount and calendar/fiscal year basis (Professional+ tier)
    - **Stripe Connect**: Org admins can connect a bank account via Stripe Connect Express onboarding
    - If connected: donations redirect to Stripe Checkout, funds are transferred to the org's bank (5% platform fee)
    - After payment: donation is confirmed and recorded via `/api/donations/confirm`
    - If not connected: donations are recorded locally (no real payment processing)
    - Admin bank account card shows connection status + "Connect Bank Account" or "Dashboard" button
    - Stripe webhook processes events at `/api/stripe/webhook` (registered before express.json())
    - Stripe schema auto-initialized on startup via `stripe-replit-sync` (runMigrations, syncBackfill)
8. **Pro Profiles**: Work history (add/edit/delete), mentorship toggle, social links, graduation year; resume upload (PDF, max 10MB) with view/replace/delete; back button for navigation; position displayed from title field; professional headshot upload (JPEG/PNG/WebP/GIF, max 5MB) displayed across all views
9. **Dark Mode**: Full theme toggle support
10. **Super Admin Dashboard**: Platform-wide oversight for users with `super_admin` role
    - **Analytics tab**: Global stats (users, orgs, posts, donations, events, revenue) + per-org breakdown with tier badges
      - **Platform Activity**: Daily login chart (30d bar graph), active user counts (today/7d/30d), total logins, avg logins/user
      - **User Locations**: Horizontal bar breakdown of user locations with counts and percentages
      - **Donation Trends**: Monthly donation bar chart (12 months), avg donation amount, recurring count
      - **Organization Engagement**: Orgs ranked by recent activity (posts+events+donations in 30d), login counts per org
      - **Organization Breakdown**: Detailed per-org cards with members, alumni, posts, events, donations, revenue, logins (30d), recent actions, and location badges
    - **Users tab**: Search/filter users; change role (Contributor/Admin/Super Admin), status, or organization; delete users with confirmation dialog; manage chapter memberships
    - **Organizations tab**: Overview of each org with member/post/event/donation counts, revenue; tier change dropdown; parent org assignment
    - Access control: sidebar link + `/admin` route only visible to `super_admin` role; API routes protected by `requireSuperAdmin` middleware; admin query cache cleared on logout
    - Safety: cannot delete own account, cannot remove/demote the last super admin
16. **Organization Settings Page**: Admin-only `/org-settings` page for managing org details
    - Edit org name and description
    - Address field with MapPin icon (shown in super admin analytics org breakdown)
    - Branding: primary/secondary color pickers with preview (Professional+ tier only, server-enforced)
    - Logo upload (Professional+ tier, server-enforced via requireTier middleware)
    - Invite link management: view, copy, and regenerate invite links
    - Sidebar link visible only for admin/super_admin with an organization
17. **Email Template Management** (Super Admin): "Emails" tab in admin dashboard
    - View all 5 transactional email templates (welcome, password_reset, donation_receipt, join_request_notification, join_request_decision)
    - Edit subject, heading, body HTML, button text, button color, active toggle
    - Live preview mode renders the template with the email wrapper
    - Send test email to the current admin's email address
    - Templates use `{{variableName}}` placeholders (e.g., `{{firstName}}`, `{{APP_NAME}}`, `{{orgName}}`)
    - `server/email.ts` loads templates from DB with hardcoded fallback if template missing/inactive
    - `email_templates` table stores templates; `buildEmailHtml()` is the shared wrapper function
    - API: `GET /api/admin/email-templates`, `PATCH /api/admin/email-templates/:id`, `POST /api/admin/email-templates/:id/test`
11. **Enterprise Dashboard**: Rollup analytics across all child chapters with aggregate stats
14. **Organization Gating**: Invite-based membership system
    - Organizations have unique invite codes; share via `/register?invite=CODE`
    - Registration with invite code creates a pending join request (user is NOT added to org until approved)
    - Without invite code: registration creates account without org; message directs users to ask admin for invite link
    - Admins approve/reject join requests; on approval, user is added to the org
    - Email notifications: admins notified of new requests; users notified of approval/rejection
    - Super admin: "Requests" tab in admin dashboard shows all org invite links + pending requests across all orgs
    - Org admin: `/join-requests` page for managing own org's requests and invite links
    - Invite codes can be regenerated (invalidates old link)
    - Duplicate join request prevention (same user + same org)
15. **Support Ticketing**: In-app tech support system (admin-only)
    - Only users with `admin` or `super_admin` role can submit tickets
    - Tickets have subject, description, category (general/bug/account/billing/feature_request), priority (low/medium/high/urgent), and status (open/in_progress/resolved/closed)
    - Org admins see only their own tickets; super admins see all tickets across all orgs
    - Super admins can update ticket status, priority, and add admin notes
    - Status filter and ticket count stats (open/in progress/resolved) on the support page
    - Sidebar link visible only to admins (org admin + super admin)

## Demo Credentials

- Super Admin: `admin` / `password123`
- Org Admin: `jthompson` / `password123` (title: "Chapter President")
- Org Admin: `rjackson` / `password123` (title: "National President", Enterprise org)
- Org Admin: `tsmith` / `password123` (title: "Chapter President", Basic org)
- Contributors: `mwilliams`, `dchen`, `arobinson`, `mgarcia`, `kbrown`, `lwilson` (all use `password123`)
