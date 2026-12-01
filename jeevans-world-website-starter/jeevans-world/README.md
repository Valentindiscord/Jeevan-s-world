# Jeevan's World — private introduction portal

An invitation-only personal profile and introduction questionnaire.

## Security behavior in this version

- The public `/` response contains only the invitation screen.
- After the visitor password is verified, the server creates an authenticated session and serves `public/private.html`.
- The private biography, application form, and personal photo files are not included in the unauthenticated HTML response.
- Direct requests for either portrait require an authenticated visitor session.
- Logout destroys the session and returns the browser to the invitation screen.
- Sessions use HTTP-only, same-site cookies; production cookies are secure.
- Login and submission endpoints are rate-limited.

## Local setup

Requires Node.js 20+ and PostgreSQL.

1. Copy `.env.example` to `.env`.
2. Create a PostgreSQL database.
3. Generate bcrypt hashes for separate visitor and administrator passwords:
   `node -e "require('bcryptjs').hash('YOUR_PASSWORD', 12).then(console.log)"`
4. Set `ACCESS_PASSWORD_HASH`, `ADMIN_PASSWORD_HASH`, `DATABASE_URL`, and a random `SESSION_SECRET` of at least 32 characters in `.env`.
5. Install dependencies and start:
   `npm install`
   `npm start`
6. Open `http://localhost:3000`.

## Deploying the fix to Render

1. Replace the files in your GitHub repository with the files in this ZIP, preserving the folder structure.
2. Commit and push the changes to the branch connected to Render.
3. Keep your existing Render environment variables; this update does not require a new password or database.
4. In Render, confirm the latest deployment finishes successfully.
5. Test the public URL in an Incognito window:
   - Before login, only the invitation screen should appear.
   - The page source should not contain the private profile text.
   - After a correct password, the private profile should load.
   - After Exit/logout, the invitation screen should return.
6. Also test that opening `/portrait-main.png` directly in an Incognito window returns `401`.

## Privacy reminders

Review all profile details before launch. Use HTTPS, keep database credentials and password hashes in the hosting provider's private environment settings, and never commit `.env`. Add an appropriate privacy notice and retention/deletion process before collecting applications.
