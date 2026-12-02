# SAN TECH Platform — Project Status

**Updated:** 20 November 2026
**Basis:** Source-code review. This is not a production end-to-end test report.

## Working areas

- Authentication, sessions, role-based permissions, user administration, SSO handoff, and password reset.
- Programs and course pathways, curriculum authoring, publishing, enrollment, learner progress, cohorts, attendance, and certificates.
- Application review and approval, reviewer assignment, bulk transitions, notifications, and audit history.
- Website content administration and public APIs for published content, site settings, catalog data, media, certificates, and contact information.
- Cloudinary media library with folders, image/video previews, replacement, bulk folder moves, and deletion.
- Appointment schedules, availability, public booking, and day/week/month calendar views.
- Dashboard reports with basic metrics and CSV export.

## Incomplete or limited

- **Manual receipt review:** There is no payment gateway or online charge in scope. The intended enrollment/payment-evidence flow—applicant uploads a receipt or image and staff approve or reject it—is not implemented in the current codebase.
- **Reports:** Basic metrics and CSV export exist; advanced cohort analytics, completion funnels, and PDF export are not implemented.
- **People management:** Instructor assignment and learner enrollment/progress exist, but dedicated instructor-directory/profile and learner-directory/profile modules are not present.
- **Communications and integrations:** Transactional email exists. Broadcast email campaigns and a general admin interface for configuring webhooks are not implemented. Existing application/review notifications are narrower than a configurable webhook system.
- **Certificate verification:** Public certificate verification exists; QR codes on certificates are not implemented.
- **Quality and responsive coverage:** A complete automated unit/end-to-end test suite and a comprehensive mobile-responsive polish pass are still outstanding.
- **Website content parity:** The public website reads published content from Platform, but several pages retain local fallback copy/data and fixed navigation/footer content. When Platform content is absent or its API is unreachable, those fallbacks can appear instead; this can conceal stale or missing Platform records.
- **Legacy CMS retirement:** The public website no longer has a live Strapi content client. However, old CMS deployment/SSO and migration tooling remain in the workspace and should only be retired after verifying they are no longer used.

## Not in scope

- A payment gateway or automatic payment processing. Enrollment decisions are intended to be based on uploaded evidence and staff approval, not a platform charge.

## Follow-up priorities

1. Add receipt/image submission and a staff approval/rejection workflow, including secure file handling and clear applicant status.
2. Make Platform content authoritative on the public website; remove or explicitly label fallback content and expose remaining editable navigation/footer settings.
3. Complete reports, people-management modules, communications/integration tooling, and certificate QR support according to product priority.
4. Add automated tests and finish responsive QA across the operational dashboard.
5. Retire the legacy CMS only after confirming production does not rely on its SSO, deployment app, or migration artifacts.

## Recent implementation notes

- Media replacement and bulk move-to-folder operations are wired to the media backend.
- Video assets are playable in the Media Library and asset details drawer.
- Course slugs are generated from the course title by the Platform API; the create form should not ask administrators to enter one.
