# ViralForge AI

ViralForge AI is a creator workspace for turning an idea into a multi-platform campaign. The app includes a responsive shell, Supabase email authentication, initial workspace onboarding, editable brand profiles, a campaign dashboard, and structured AI campaign planning.

## Local setup

1. Use Node.js 24 and run `npm ci`.
2. Copy `.env.example` to `.env.local`. Set the Supabase project URL, publishable key and application origin.
3. Set `OPENAI_API_KEY` on the server to enable AI planning. Set `OPENAI_MODEL` to a model that supports structured outputs, or use the default `gpt-4.1-mini`.
4. Enable email authentication and email confirmation in Supabase. Set the Site URL to the application origin and allow its `/auth/confirm` URL.
5. In the Supabase confirmation email template, use `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email` as the confirmation link. In the reset template use `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery`.
6. Apply the SQL migrations in filename order from `supabase/migrations/` to your development Supabase project before opening the workspace. Use `supabase db push` for a linked project or run each pending migration once in the SQL Editor.
7. Run `npm run dev`. Open http://localhost:3000.

Run `npm run lint`, `npm run typecheck`, `npm run test:db`, `npm run test:ai`, and `npm run build` after installing dependencies. Before deploying, verify signup, confirmation, login, access to the workspace after a refresh, password recovery, logout and unauthenticated redirects against a configured Supabase test project.

## AI campaign planning

Open a saved campaign and choose **Generate AI plan and drafts**. The server sends the campaign title and brief plus the linked brand profile to OpenAI only when a workspace owner or editor requests generation. The saved plan includes an objective, audience hypotheses, strategy, validation steps, and drafts for LinkedIn, Instagram, and YouTube Shorts.

The workflow uses the supplied campaign context and generates research hypotheses and follow-up steps. External research, editable draft histories, and durable generation quotas remain pending. Apply the campaign planning migration and configure the server-side key before live testing.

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
