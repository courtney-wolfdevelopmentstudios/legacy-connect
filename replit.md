# Legacy Connect

## Overview
Legacy Connect is a white-label, multi-tenant networking platform designed for collegiate organizations. It provides a private, LinkedIn-style community experience, incorporating robust alumni engagement features and advanced fundraising tools. The platform aims to empower collegiate organizations to build stronger communities, facilitate networking among members and alumni, and streamline fundraising efforts. Its key capabilities include a social feed, member directory, event management, direct messaging, and a comprehensive giving page with Stripe integration.

## User Preferences
I prefer iterative development with a focus on clear, maintainable code. Please ask before making significant architectural changes or adding new external dependencies. I appreciate detailed explanations for complex implementations.

## System Architecture

**Frontend**:
-   **Frameworks**: React, TypeScript, Vite
-   **Styling**: Tailwind CSS, shadcn/ui
-   **Routing**: wouter
-   **Data Fetching**: TanStack Query
-   **UI/UX**: Features dark/light theme toggle, a navigation sidebar with tier-based gating, and custom branding options (logo, colors) for Professional+ tiers. Branding colors dynamically override CSS custom properties (--primary, --sidebar-primary, --accent, etc.) via a BrandingProvider component. Organizations can toggle between stock (default) and custom colors.

**Backend**:
-   **Framework**: Express.js with TypeScript
-   **Authentication**: Passport.js with local strategy, session-based using connect-pg-simple. Employs hardened session security with httpOnly and secure (production) cookies, a 2-hour idle timeout with rolling refresh, and double-submit CSRF protection.
-   **API Design**: Features tier-gating middleware for protected routes and Zod for API endpoint validation.

**Database**:
-   **Type**: PostgreSQL
-   **ORM**: Drizzle ORM
-   **Schema**: Includes tables for organizations, users, posts, comments, events, messages, donations, user organizations, join requests, support tickets, and user activity logs.

**Core Features & Design Patterns**:
-   **Multi-tenancy**: Organizations have custom branding and invite-based membership. Logged-in users without an org see a "Join Organization" screen where they can paste an invite code/link to submit a join request. Invite links for already-logged-in users auto-submit the request. Enterprise organizations can have child chapters with rollup analytics.
-   **Role-Based Access**: `super_admin`, `admin`, and `contributor` roles manage application permissions.
-   **Tier System**: Three pricing tiers (Basic, Professional, Enterprise) enforce feature gating on both frontend and backend. Organizations have a `billingInterval` field (monthly/annual) with 25% annual discount. Landing page shows monthly/annual toggle on pricing. Super admins can set billing interval per org.
-   **Transactional Emails**: Integrated email service for welcome, password reset, and donation receipts.
-   **Rate Limiting**: IP-based and user-based rate limiting on all API endpoints, with stricter limits on authentication routes.
-   **Social Features**: Threads feed with topics, likes, comments, and image attachments.
-   **Member Management**: Comprehensive directory with search/filter, segmented into collegiate members and alumni, with leadership grouping.
-   **Event Management**: Creation, RSVP tracking, and virtual meeting support.
-   **Direct Messaging**: Real-time messaging between members.
-   **Giving Page**: Alumni-only access for donations, recurring support, and analytics. Integrates with Stripe Connect.
-   **User Profiles**: Professional profiles with work history, mentorship toggle, social links, graduation year, resume upload, and professional headshots.
-   **Admin Dashboards**:
    -   **Super Admin**: Platform-wide analytics (users, orgs, revenue), user management, organization management (tier changes, parent org assignment), and email template management.
    -   **Org Admin**: Manage organization settings (name, description, branding, invite links), join requests, and support tickets.
-   **Support Ticketing**: In-app tech support system for admins to submit and manage tickets.

## External Dependencies

-   **Stripe**: For payment processing (Stripe Checkout), bank account connections (Stripe Connect Express), and webhook handling for donation and subscription events. Utilizes `stripe-replit-sync` for schema initialization.
-   **Resend**: Email client for sending transactional emails (welcome, password reset, donation receipts, join request notifications).
-   **Tailwind CSS**: Utility-first CSS framework for styling.
-   **shadcn/ui**: Component library for UI elements.
-   **PostgreSQL**: Relational database.
-   **Passport.js**: Authentication middleware.
-   **connect-pg-simple**: PostgreSQL-backed session store for Express.
-   **Vite**: Frontend build tool.
-   **React**: Frontend JavaScript library.
-   **TypeScript**: Statically typed superset of JavaScript.
-   **Express.js**: Backend web application framework.
-   **Drizzle ORM**: TypeScript ORM for PostgreSQL.
-   **TanStack Query**: Data fetching and caching library for React.
-   **wouter**: Small routing library for React.
-   **Zod**: TypeScript-first schema declaration and validation library.