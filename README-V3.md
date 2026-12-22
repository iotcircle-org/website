# IoT Circle V3 — deployment checklist

This upgrade preserves the original static directory and Netlify project-submission form when no backend is configured. It adds a Supabase-powered community, versioned policy acceptance, partner directory and moderation, enhanced project filter/search, citations, public resume link and demonstration requirements.

## Before activating
- Use a new dedicated Supabase project in an EU region, with a plan you approve. Do not apply these migrations to an unrelated database.
- Review/finalize policies.html: legal data controller, private support/privacy contact address, actual processing bases and retention schedule, provider agreements and transfer safeguards. The policy copy is a draft and is not legal advice. Do not turn on the public new-account flow before review.
- Use a staging/deploy preview and verify permissions, data visibility, login and account flows before merging the website's main branch.
- Enable the Email provider and verified email flow; for public magic links configure production SMTP (Supabase default is limited and may only send to team addresses). Optional GitHub and Google sign-in require provider OAuth application setup and secrets entered directly into the Supabase dashboard, never here.
- Confirmed operator: IoT Circle, operated independently by Dinesh Kumar Sah. Confirmed support/privacy contact: dksah.iitd@gmail.com. Student sign-in uses verified email magic links (not restricted to institutional domains). Configure production SMTP before launch. Never paste passwords, database connections, service-role keys, OAuth client secrets or SMTP passwords into GitHub or browser JS.

## Database
1. In the new project's SQL editor, run supabase/migrations/20261219000100_v3.sql.
2. Run supabase/migrations/20261219000200_legacy.sql. It preserves all four original listings but marks them as examples/test entries. No license, consent, real institutional partnership, or author account is inferred. Examples cannot be rated. Real authors submit through the new process.
3. Run supabase/migrations/20261219000300_rpc_hardening.sql (private elevated implementations, public invoker wrappers).
4. Run supabase/migrations/20261219000400_admin_delegation.sql to enable owner-controlled administrator appointment and removal.
5. In a separate disposable test project, run tests/database-smoke.sql; check RLS/security advisor and test anonymous, verified, unverified, coordinator, suspended and admin roles. Do not execute synthetic fixtures in the production project.
6. Sign in with your actual email and complete the profile/acceptance. In SQL editor, verify the account UUID from Authentication → Users and promote only your own confirmed account:
   ```sql
   begin;
   update public.profiles set role = 'admin'
   where id = 'REPLACE-WITH-YOUR-VERIFIED-UUID'
   and not suspended
   and exists (select 1 from auth.users u where u.id = profiles.id and u.email_confirmed_at is not null)
   and exists (select 1 from public.policy_acceptances a where a.user_id = profiles.id and a.policy_version = '2026-12-19-v3');
   insert into circle_private.admin_managers(user_id)
   select id from public.profiles
   where id = 'REPLACE-WITH-YOUR-VERIFIED-UUID' and role = 'admin'
   and not suspended
   and exists (select 1 from auth.users u where u.id = profiles.id and u.email_confirmed_at is not null)
   and exists (select 1 from public.policy_acceptances a where a.user_id = profiles.id and a.policy_version = '2026-12-19-v3')
   on conflict do nothing;
   commit;
   ```
   Do not grant roles via arbitrary email or client metadata. The platform owner can subsequently appoint or remove other registered, verified administrators from admin.html using exact email lookup. Ordinary administrators cannot grant privileges; role changes are audited. No service-role key needed in browser.
7. For emails that predate V3 in Netlify Forms, retain the original private submissions. Review and ask authors to resubmit with new consent, video/license fields and authenticated ownership; don't bulk publish existing emails or invent consent.

## Netlify build
Keep Git integration and Forms detection enabled for the production deployment. Public Netlify deploy previews are read-only by default and have no form processing and a noindex header. The designated PR #1 preview can enable invite-only test authentication using IOTCIRCLE_TEST_SUPABASE_URL and IOTCIRCLE_TEST_SUPABASE_PUBLISHABLE_KEY scoped to deploy-preview; Supabase signup must be disabled and only invited testers allowed. Invited users may test submission and moderation with fictional names, TEST-prefixed project/institution titles, example.com contact addresses and fictional resource links. Do not collect real student data or migrate these test policy acceptances to production. All other previews continue to have no database key. Use a separate controlled environment for authenticated acceptance tests. Set build environment values (production only after review; staging may use its own test project):
- SUPABASE_URL = the project URL (https://PROJECT.supabase.co)
- SUPABASE_PUBLISHABLE_KEY = the public sb_publishable_... key (NOT secret/service_role)
- IOTCIRCLE_CONTROLLER = confirmed legal data controller name
- IOTCIRCLE_CONTACT_EMAIL = private support and privacy contact
- IOTCIRCLE_POLICY_APPROVED = true only after policy review
- AUTH_GITHUB = true only after GitHub OAuth is configured
- AUTH_GOOGLE = true only after Google OAuth is configured

Netlify build runs node scripts/configure.mjs. It builds dist/ with public pages and assets only, then writes ONLY public configuration into dist/assets/js/config.js. In Supabase Auth URL configuration, set Site URL to https://iotcircle.org and add https://iotcircle.org/account.html (plus exact staging callback URL). Do not use wildcard production redirects. The client library is pinned to a specific Supabase JS version on jsDelivr; test it and review dependency security before launch. The build intentionally rejects a missing key/URL pair, secret-looking key or unreviewed legal contact.

Without backend configuration, directory/template/policy pages and Netlify review forms work as static pages; account/ratings/comments are explicitly disabled, not simulated. With backend configuration, authenticated submissions go into the database and admins receive in-app notifications, not the original Netlify submission email. Configure a separate approved transactional notification workflow if email delivery to administrators is required. No SMTP passwords or OAuth secrets belong in GitHub.

## Review and validation
- A human reviewer must independently verify a public repo, project site, video actually plays for 120 seconds or longer, actual license texts, author consent, and institution association. Client and database enforce the declared duration and required inputs but cannot prove actual video length or authorship.
- Check external links manually (no server-side crawler to avoid unsafe arbitrary URL fetching).
- For partner approvals, verify official institutional domain and coordinator authority; confirm permission for logo; approve only then.
- Existing examples remain marked and excluded from live student-project metrics. User ratings are community opinions, not academic grades. One per verified account, author linkage is explicit, and registered co-authors should be linked by admin before participation.
- Users can modify/remove own rating, edit/delete own comments (edited comments return to moderation), report content, bookmark or appreciate. Admin can review projects, partners, comments, reports, hide projects, suspend members and link co-authors. Coordinators see linked published projects, not private submission details. Reports do not automatically remove content.
- Public project and institution pages expose only approved listing fields. All listing metadata is public, including optional resume URL if provided. Don't publish personal contact information or confidential data in public text.
- A manual privacy request process is specified; before production, implement or document actual retention/deletion operations and designated contact procedures. No automatic account deletion or GDPR certification is claimed.
- No automatic verification of external videos, licenses, identities or institutional affiliation; review is deliberate.
- The student template still requires GitHub Pages to be enabled once. Subsequent commits deploy with the existing GitHub Actions workflow.

## Tests
Static checks: python tests/static_test.py (requires lxml) and node tests/core.cjs.
Full browser smoke: install Playwright + Chromium locally; run a static HTTP server on 8765 for website and 8766 for template; node tests/smoke.cjs. Database smoke SQL requires a real fresh Supabase test environment. Test real magic links, OAuth, account bootstrap and complete end-to-end flows before launching.

## Live invite-only testing and historical archive
The previous published V2 source is preserved in `archive/v2-2026-12-19` (Git branch). `/archive/v2/` hosts a read-only copy; the archived project submission form was removed and the original source is unchanged in the archive branch. The current website footer links to this archive. Old Netlify submissions are retained, not imported or published.

The live domain may connect to staging only with the separate `IOTCIRCLE_LIVE_TEST_SUPABASE_URL` and `IOTCIRCLE_LIVE_TEST_SUPABASE_PUBLISHABLE_KEY` pair, in the production context on the IoT Circle site main branch. This mode is limited to invited, verified test accounts and fictional projects/institutions, no public registration or production consents; the UI has a test warning and indexing is discouraged. Add only the exact https://iotcircle.org/account.html auth callback, retaining the existing preview callback. Supabase signup stays disabled. Without an approved backend, production is explicitly read-only. When ready for genuine production use, remove the live-test pair, create a dedicated production project, complete legal and institutional approval, and configure the normal production backend and reviewed policies. Never migrate test consents or synthetic records.

## V3.1 public launch (22 December 2026)

The independent operator has authorized the existing IoT Circle project, provider use and operational privacy rules. The launch uses the existing Supabase URL and publishable key in the live-context Netlify settings; no secret is exposed. `IOTCIRCLE_PUBLIC_LAUNCH=true` is honored only by the actual production site/main branch. New previews have no backend. Only set this flag after applying and checking `supabase/launch/public_launch_v31.sql`, confirming custom SMTP, verified signups, and reviewing the current policies. The migration archives the identified fictional projects and partner without deleting records. Revise any older test-only acceptance through the Account page. Existing role assignments are unchanged. The old policy acceptance endpoint cannot record public acceptance.

Project cover photographs are optional. Browser preprocessing converts eligible JPEG, PNG or WebP (2 MiB maximum input) into resized JPEGs, stripping metadata. Storage is private, with owner/admin access until the submission is approved, and short-lived read URLs for published projects. Admins must review the image and the rights declaration. The database binds the cover to a verified submitter and limits its visibility; arbitrary URLs are not accepted as cover photos. The standard category cover remains when no upload is supplied or image loading fails. Rejected/abandoned covers must be reviewed and cleaned using the Storage dashboard or API as part of the manual retention review; do not delete objects using SQL. Unpublishing stops issuance of fresh public signed URLs; existing URLs expire after ten minutes.

The operator handles retention reviews and subject requests manually using the contact on Policies. Schedule the annual review of unsuccessful submissions, inactive accounts and routine moderation/security records; this release does not install a destructive auto-purge. Public launch smoke checks: new verified email signup, re-acceptance by an existing admin, submit a real project with and without photo; confirm only submitter/admin can access pending photos; approve; verify listing/cover, citation, rating/comment moderation; reject a separate non-published submission; apply and review a partner. Use consenting testers and remove test listings afterward.
