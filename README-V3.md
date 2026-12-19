# IoT Circle V3 — deployment checklist

This upgrade preserves the original static directory and Netlify project-submission form when no backend is configured. It adds a Supabase-powered community, versioned policy acceptance, partner directory and moderation, enhanced project filter/search, citations, public resume link and demonstration requirements.

## Before activating
- Use a new dedicated Supabase project in an EU region, with a plan you approve. Do not apply these migrations to an unrelated database.
- Review/finalize policies.html: legal data controller, private support/privacy contact address, actual processing bases and retention schedule, provider agreements and transfer safeguards. The policy copy is a draft and is not legal advice. Do not turn on the public new-account flow before review.
- Use a staging/deploy preview and verify permissions, data visibility, login and account flows before merging the website's main branch.
- Enable the Email provider and verified email flow; for public magic links configure production SMTP (Supabase default is limited and may only send to team addresses). Optional GitHub and Google sign-in require provider OAuth application setup and secrets entered directly into the Supabase dashboard, never here.
- Configure an actual public support address and controller name. Never paste passwords, database connections, service-role keys, OAuth client secrets or SMTP passwords into GitHub or browser JS.

## Database
1. In the new project's SQL editor, run supabase/migrations/20261219000100_v3.sql.
2. Run supabase/migrations/20261219000200_legacy.sql. It preserves all four original listings but marks them as examples/test entries. No license, consent, real institutional partnership, or author account is inferred. Examples cannot be rated. Real authors submit through the new process.
3. Run supabase/migrations/20261219000300_rpc_hardening.sql (private elevated implementations, public invoker wrappers).
4. In a separate disposable test project, run tests/database-smoke.sql; check RLS/security advisor and test anonymous, verified, unverified, coordinator, suspended and admin roles. Do not execute synthetic fixtures in the production project.
5. Sign in with your actual email and complete the profile/acceptance. In SQL editor, verify the account UUID from Authentication → Users and promote only your own confirmed account:
   ```sql
   update public.profiles set role = 'admin'
   where id = 'REPLACE-WITH-YOUR-VERIFIED-UUID';
   ```
   Do not grant roles via arbitrary email or client metadata. Staff administration is through admin.html; no service-role key needed in browser.
6. For emails that predate V3 in Netlify Forms, retain the original private submissions. Review and ask authors to resubmit with new consent, video/license fields and authenticated ownership; don't bulk publish existing emails or invent consent.

## Netlify build
Keep Git integration and Forms detection enabled for the production deployment. Public Netlify deploy previews are intentionally read-only, with no database key or form processing and a noindex header. Use a separate controlled environment for authenticated acceptance tests. Set build environment values (production only after review; staging may use its own test project):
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
