# ViralForge AI

ViralForge AI is a creator workspace for turning an idea into a multi-platform campaign. This commit starts Milestone 1 with a responsive shell and Supabase email authentication.

## Local setup

1. Use Node.js 24 and run `npm ci`.
2. Copy `.env.example` to `.env.local`. Set the Supabase project URL, publishable key and application origin.
3. Enable email authentication and email confirmation in Supabase. Set the Site URL to the application origin and allow its `/auth/confirm` URL.
4. In the Supabase confirmation email template, use `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email` as the confirmation link. In the reset template use `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery`.
5. Run `npm run dev`. Open http://localhost:3000.

Run `npm run lint`, `npm run typecheck`, and `npm run build` after installing dependencies. Before deploying, verify signup, confirmation, login, access to the workspace after a refresh, password recovery, logout and unauthenticated redirects against a configured Supabase test project.

## Architecture and milestones

The App Router serves public and authenticated pages. Server actions call Supabase Auth with cookie-backed sessions. The proxy validates the user before serving the protected workspace and recovery pages. Future tenant data access must independently authorize each request at the resource boundary.

| Milestone | Scope |
| --- | --- |
| 1 | Repository foundation, styling and authentication |
| 2 | Prisma migrations, workspace membership, onboarding and brand memory |
| 3 | Campaign CRUD and dashboard |
| 4 | Structured research, strategy and AI orchestration |
| 5 | Platform-specific content generation and editing |
| 6 | Explainable scoring and optimization |
| 7 | Carousel exports and image generation |
| 8 | Storyboards and video rendering |
| 9 | Calendar, publishing adapters and creator approval |
| 10 | Analytics, experiment lab and seven-day Creator Autopilot |
| 11 | Security review and comprehensive testing |
| 12 | Deployment, production verification and demo |

Start the database with workspace membership and brand ownership. Reference workspace IDs from campaigns, drafts and media. Authorize membership through the server data layer and apply RLS wherever tables are exposed through Supabase's data API. Use versioned Prisma migrations and indexes that start with workspace ID for tenant-scoped queries.

Deployment risks include email templates and redirect allowlists across preview and production, workspace isolation, live AI costs, publishing scopes and quotas, and render-worker resource limits. The lockfile records the dependency versions used for this milestone.
