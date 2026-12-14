# Project memory

## Product intent & audience

- Node.js starter (vite-react) currently includes a sign-in/auth flow with a dashboard destination.
- App appears to support user accounts with an "active" flag; deactivated accounts are signed out with a deactivation notice.

## Brand personality & voice

- Not yet established beyond `.bolt/prompt` guidance; no specific tone observed yet.

## Visual design & UX direction

- JSX + Tailwind CSS, React hooks, lucide-react icons (per `.bolt/prompt`; no additional UI/icon packages unless requested).
- Uses Lucide icons for logos.
- Sign-in screen exists with email/password form; no "Forgot password" reset flow yet (identified as a gap).

## Decisions, constraints & rationale

- Auth is handled via Supabase: app authenticates over Supabase's API channel (which is healthy), while direct SQL/database query access was timing out during troubleshooting.
- Sign-in flow verified correct: form → auth call → redirect to dashboard.
- Error states observed/likely: "Invalid login credentials", "Email not confirmed", deactivation via active flag.
- Keep authentication requirements and references to secure storage; never store credentials in memory.

## Open questions & assumptions

- Exact sign-in error message user sees (unanswered) — needed to distinguish wrong password vs. unconfirmed email vs. deactivated account.
- Whether email confirmation is enabled on the Supabase project.
- Whether to add a password-reset flow once root cause is known.
- Database connection timeouts: transient outage vs. persistent misconfiguration (unresolved).