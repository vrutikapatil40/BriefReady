# BriefReady integration
Follow ../START_HERE.txt and run ../SETUP_DATABASE.sql in your existing project.
The interface uses the generated public Supabase key for Auth, then sends
the user's access token to the same-origin /api routes. FastAPI verifies the
token with Supabase Auth, checks issuer/audience/subject/expiry/verification,
and queries briefready_projects as the authenticated caller with RLS.
The service secret is used only on the backend for atomic AI quota reservation.
The old projects table is preserved and not automatically migrated.
Do not deploy the old Figma Edge Function. It is not used here.
