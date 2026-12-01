# Jeevan's World — private matrimonial portal

A luxury, invitation-only personal profile and marriage-compatibility questionnaire.

## What's included
- Shared invitation-password entrance (server-side verification).
- Private profile pages with the two supplied portraits.
- Personal story, family, lifestyle and relationship questionnaire.
- PostgreSQL-backed application submissions.
- Separate administrator password and private application inbox.
- Server-side sessions, secure cookies in production, security headers and login/submission rate limits.

## Important privacy and accuracy notes
- This is a deployable starter project, not a live hosted website.
- Do not publish military intelligence affiliation, unit numbers, operational details, duty schedules, deployment information, or other sensitive service information. The public profile deliberately uses a general Armed Forces description.
- The personal profile text is based on information supplied in the conversation. Review every statement before launch.
- The uploaded biodata PDF lists a height of 6'1", while earlier profile information mentioned 5'11". This starter does not publish height pending confirmation.
- Some family/pet details can change; verify them before publishing.
- The current app collects only the questionnaire fields shown. Do not ask applicants for government IDs, bank details, passwords, or unnecessary sensitive information.
- Add a clear privacy notice and retention/deletion process before inviting applicants. Restrict administrator access, use HTTPS, keep database backups encrypted, and delete submissions when no longer needed.
- The shared invitation password is intentionally the mode selected in the setup conversation. For individual invitation codes, replace this with per-invite tokens and expiry.

## Local setup
Requires Node.js 20+ and PostgreSQL.

1. Copy `.env.example` to `.env`.
2. Create a PostgreSQL database.
3. Generate bcrypt hashes for two different passwords (visitor and administrator). For example, with the dependencies installed:
   `node -e "require('bcryptjs').hash('YOUR_PASSWORD', 12).then(console.log)"`
4. Set `ACCESS_PASSWORD_HASH`, `ADMIN_PASSWORD_HASH`, `DATABASE_URL`, and a long random `SESSION_SECRET` in `.env`.
5. Install and run:
   `npm install`
   `npm start`
6. Open `http://localhost:3000`.

## Hosting
Deploy the Node.js app to a host that supports Node.js and PostgreSQL. Configure all environment variables in the host's private settings. Use a custom domain and enforce HTTPS. Do not put passwords or database credentials in frontend files or commit `.env`.

The administrator link is at the bottom of the website. It is protected by the separate administrator password.
