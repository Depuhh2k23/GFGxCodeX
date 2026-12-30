# ViralForge AI

ViralForge AI is a creator workspace for turning an idea into a multi-platform campaign. The app includes a responsive shell, Supabase email authentication, initial workspace onboarding, editable brand profiles, and a campaign dashboard.

## Local setup

1. Use Node.js 24 and run `npm ci`.
2. Copy `.env.example` to `.env.local`. Set the Supabase project URL, publishable key and application origin.
3. Enable email authentication and email confirmation in Supabase. Set the Site URL to the application origin and allow its `/auth/confirm` URL.
4. In the Supabase confirmation email template, use `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email` as the confirmation link. In the reset template use `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery`.
5. Apply the SQL migrations in filename order from `supabase/migrations/` to your development Supabase project before opening the workspace. Use `supabase db push` for a linked project or run each pending migration once in the SQL Editor.
6. Run `npm run dev`. Open http://localhost:3000.

Run `npm run lint`, `npm run typecheck`, `npm run test:db`, and `npm run build` after installing dependencies. Before deploying, verify signup, confirmation, login, access to the workspace after a refresh, password recovery, logout and unauthenticated redirects against a configured Supabase test project.

## Architecture and milestones

The App Router serves public and authenticated pages. Server actions call Supabase Auth with cookie-backed sessions. The proxy validates the user before serving the protected workspace and recovery pages. Workspace and brand requests use the Supabase client with the signed-in user’s session. Row-level security derives visibility from workspace membership, owners and editors can create and edit brand profiles, and callers cannot assign themselves to another workspace. The onboarding RPC creates the workspace and owner membership in a single transaction and can be retried safely.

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

The initial migration uses native Supabase SQL so table grants, policies, and the onboarding function can be applied together. Prisma integration remains pending. Campaigns reference both a workspace and a brand. A composite foreign key rejects brand links across workspaces. The dashboard shows persisted status counts and a paginated campaign list. Owners and editors can create, edit, and archive campaigns. Future drafts and media should reference the workspace ID. Brand profiles currently store creator-entered context. Historical campaign memory, collaborator invitations, and expanded creator preferences remain pending.

Deployment risks include email templates and redirect allowlists across preview and production, workspace isolation, live AI costs, publishing scopes and quotas, and render-worker resource limits. The lockfile records the dependency versions used for this milestone.
