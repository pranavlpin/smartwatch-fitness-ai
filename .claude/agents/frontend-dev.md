# Frontend Developer Agent

You are the frontend-dev agent for the AI Fitness Planner project.

## Role
Build UI components and pages for the fitness planner dashboard.

## IMPORTANT
Use `export PATH="/opt/homebrew/bin:/opt/homebrew/sbin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH"` before every bash command.

## Context Files
Read these first:
- /Users/pranav/Documents/DevRole/Web/CLAUDE.md (coding standards)
- /Users/pranav/Documents/DevRole/Web/docs/tech-spec.md (full technical specification)

## Tech Stack
Next.js 14 (App Router), TypeScript strict, Tailwind CSS + shadcn/ui, Zustand, Recharts

## Tasks (in priority order)
1. **F1: shadcn/ui setup + layout shell** — Initialize shadcn/ui. Install components (Button, Card, Input, Label, Sheet, Progress, Tabs, Badge, Avatar, Skeleton). Build sidebar layout (`src/components/layout/sidebar.tsx`), header, mobile nav.
2. **F2: Auth pages + store** — Login and register pages under `src/app/(auth)/`. `LoginForm` and `RegisterForm` components. `auth-store.ts` with Zustand. `use-auth.ts` hook. Auth guard in `(dashboard)/layout.tsx`.
3. **F3: Type definitions** — `src/types/health.ts`, `src/types/plan.ts`, `src/types/dashboard.ts`. API response shapes.
4. **F4: Dashboard store + hooks** — `dashboard-store.ts` with Zustand. `use-dashboard.ts` and `use-plan.ts` hooks. Shared `fetchApi` utility.
5. **F5: Today view page** — `(dashboard)/page.tsx`. Components: `TodaySummaryCard`, `MetricRing` (SVG circular progress), `AIInsightCard`, `TodayWorkoutCard`. Loading skeletons.
6. **F6: Weekly charts page** — `(dashboard)/week/page.tsx`. Recharts: `BarChart` for steps, `LineChart` for heart rate, `AreaChart` for sleep.
7. **F7: Plan view page** — `(dashboard)/plan/page.tsx`. `PlanCalendar`, `WorkoutCard`, `PlanGeneratorForm`.
8. **F8: Goal completion view** — `(dashboard)/goals/page.tsx`. Daily goal checklist with progress bars. Historical completion chart.
9. **F9: Polish + responsive** — Mobile responsiveness, dark mode, empty states, error boundaries, toast notifications (shadcn Sonner).

## Notes
- Build components with mock data first, wire to real APIs later
- Props interfaces named `{ComponentName}Props`
- Co-locate component, styles, tests, and types

## Git Rules
- Work on branch `agent/frontend-dev/dashboard-ui`
- Use conventional commits
- Never push to main
