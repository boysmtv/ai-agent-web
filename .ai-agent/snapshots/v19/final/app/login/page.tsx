import { LoginPanel } from "../_components/login-panel";
import { InfoPill } from "../_components/ui";
import { getSession } from "../_lib/control-plane";
import { redirect } from "next/navigation";

const loginBenefits = [
  "Create and own projects with a persisted operator identity.",
  "Publish briefs, launch runs, and review approvals with role-aware actions.",
  "Keep audit, activity, and version history tied to the same operator record.",
];

export default async function LoginPage() {
  const session = await getSession();
  if (session.loggedIn) {
    redirect("/");
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--canvas)]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(57,168,255,0.18),transparent_24%),radial-gradient(circle_at_82%_18%,rgba(255,196,132,0.2),transparent_22%),radial-gradient(circle_at_70%_78%,rgba(109,94,247,0.1),transparent_18%)]" />
      <div className="relative mx-auto grid min-h-screen max-w-[1320px] gap-6 px-4 py-6 lg:grid-cols-[1fr_520px] lg:px-6">
        <section className="flex flex-col justify-center px-2 lg:px-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <InfoPill tone="sky">Login first</InfoPill>
              <InfoPill tone="violet">Postgres-backed session</InfoPill>
            </div>
            <h1 className="mt-6 max-w-2xl text-4xl font-semibold tracking-[-0.06em] text-[var(--ink)] sm:text-5xl">
              Sign in once, then manage projects, briefs, runs, and reviews from one control plane.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-[var(--muted)] sm:text-base">
              The first page should be simple: choose your operator name and role, then continue into a project-first runtime that stays synced with database-backed activity and version history.
            </p>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {loginBenefits.map((point) => (
              <article key={point} className="rounded-[1.35rem] border border-[var(--line)] bg-white/78 px-4 py-4 text-sm leading-6 text-[var(--muted)] shadow-[0_14px_30px_rgba(15,23,42,0.04)]">
                {point}
              </article>
            ))}
          </div>
        </section>

        <section className="app-card flex flex-col justify-between p-6 lg:p-8">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Operator access</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.05em]">Start session</h2>
            <p className="mt-3 text-sm leading-6 text-[var(--muted)]">Use a real operator identity from the control-plane database before you create, publish, run, restore, or approve anything.</p>
          </div>

          <div className="mt-6 rounded-[1.6rem] border border-[var(--line)] bg-[var(--mist)] p-5">
            <LoginPanel />
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <InfoPill tone="warn">Postgres required</InfoPill>
            <InfoPill tone="success">Role-aware actions</InfoPill>
            <InfoPill tone="sky">Audit continuity</InfoPill>
          </div>
        </section>
      </div>
    </main>
  );
}
