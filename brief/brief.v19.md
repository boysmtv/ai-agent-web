# Brief v19 - UX Simplification and Information Hierarchy

## Goal

Make `ai-agent-web` easier to operate by reducing information density, moving deep detail into the right pages, and simplifying the main operator flow.

## Required Outcomes

1. Simplify the dashboard so it focuses on:
   - recent projects
   - active runs
   - pending approvals
   - compact platform health
2. Remove internal or overly detailed system information from the default dashboard view.
3. Turn project detail into a tabbed surface so one page does not try to show every project concern at once.
4. Move approval inspection into a dedicated approval detail page instead of opening long inline detail inside approval cards.
5. Keep create-project as a brief-first flow, but collapse the heavy AI analysis by default so the operator starts from summary, recommendation, and open questions.
6. Keep project, run, artifact, version, and code capabilities intact while reducing noise in their list views.

## UX Direction

- default view should be concise
- detail should move deeper, not disappear
- technical metadata should be hidden behind an explicit reveal
- project pages should separate overview, briefs, versions, runs, artifacts, code, and audit
- approval queue should be fast to scan

## Verification

- `npm run build`
- frontend route tests
- control-plane project/brief management test
- Docker review stack refreshed after the change
