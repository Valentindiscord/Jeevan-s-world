const express = require("express");
const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const path = require("path");
const crypto = require("crypto");

const required = ["DATABASE_URL", "SESSION_SECRET", "ACCESS_PASSWORD_HASH", "ADMIN_PASSWORD_HASH"];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  console.error("SESSION_SECRET must be at least 32 characters.");
  process.exit(1);
}

const app = express();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSLMODE === "disable" ? false : { rejectUnauthorized: false }
});
const PORT = process.env.PORT || 3000;
const secureCookies = process.env.NODE_ENV === "production";

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:"],
      scriptSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));
app.use(express.urlencoded({ extended: false, limit: "30kb" }));
app.use(express.json({ limit: "30kb" }));

app.use(session({
  store: new PgSession({ pool, tableName: "user_sessions", createTableIfMissing: true }),
  name: "jw.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: secureCookies,
    sameSite: "strict",
    maxAge: 1000 * 60 * 60 * 8
  }
}));

// Separate visitor and administrator limits.
// Successful logins do not consume the failed-attempt allowance.
const unlockLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: "Too many incorrect access attempts. Please wait 15 minutes before trying again."
    });
  }
});

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: "Too many incorrect administrator sign-in attempts. Please wait 15 minutes before trying again."
    });
  }
});

const submitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: "Too many submissions. Please try again later."
    });
  }
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS applications (
      id UUID PRIMARY KEY,
      submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      applicant_name TEXT NOT NULL,
      applicant_email TEXT,
      answers JSONB NOT NULL
    )
  `);
}
function requireVisitor(req, res, next) {
  if (req.session && req.session.visitor === true) return next();
  return res.status(401).json({ error: "Please unlock the private portal first." });
}
function requireAdmin(req, res, next) {
  if (req.session && req.session.admin === true) return next();
  return res.status(401).json({ error: "Administrator sign-in required." });
}

app.post("/api/unlock", unlockLimiter, async (req, res) => {
  const password = String(req.body.password || "");
  const ok = await bcrypt.compare(password, process.env.ACCESS_PASSWORD_HASH);
  if (!ok) return res.status(401).json({ error: "That access password is not correct." });
  req.session.visitor = true;
  req.session.admin = false;
  res.json({ ok: true });
});

app.post("/api/admin-login", adminLoginLimiter, async (req, res) => {
  const password = String(req.body.password || "");
  const ok = await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH);
  if (!ok) return res.status(401).json({ error: "Administrator password is not correct." });
  req.session.admin = true;
  res.json({ ok: true });
});

app.get("/api/session", (req, res) => {
  res.json({ visitor: req.session?.visitor === true, admin: req.session?.admin === true });
});

app.post("/api/submit", submitLimiter, requireVisitor, async (req, res) => {
  const body = req.body || {};
  const name = String(body.name || "").trim().slice(0, 120);
  const email = String(body.email || "").trim().slice(0, 254);
  const answers = body.answers && typeof body.answers === "object" ? body.answers : {};
  if (!name) return res.status(400).json({ error: "Please enter your name." });

  const allowed = [
    "age", "location", "education", "profession", "family", "interests",
    "lifestyle", "diet", "smoking", "drinking", "marriage_timeline",
    "children", "career_after_marriage", "location_preference",
    "relationship_values", "expectations", "anything_else"
  ];
  const clean = {};
  for (const key of allowed) {
    const value = answers[key];
    if (typeof value === "string") clean[key] = value.trim().slice(0, 4000);
    else if (Array.isArray(value)) clean[key] = value.filter(v => typeof v === "string").slice(0, 20).map(v => v.slice(0, 200));
  }
  const id = crypto.randomUUID();
  await pool.query(
    "INSERT INTO applications (id, applicant_name, applicant_email, answers) VALUES ($1, $2, $3, $4)",
    [id, name, email || null, clean]
  );
  res.json({ ok: true, reference: id });
});

app.get("/api/applications", requireAdmin, async (_req, res) => {
  const result = await pool.query(
    "SELECT id, submitted_at, applicant_name, applicant_email, answers FROM applications ORDER BY submitted_at DESC LIMIT 200"
  );
  res.json(result.rows);
});

app.post("/api/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.use(express.static(path.join(__dirname, "public"), { index: false, maxAge: secureCookies ? "1h" : 0 }));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

initDb().then(() => {
  app.listen(PORT, () => console.log(`Jeevan's World running on port ${PORT}`));
}).catch(err => {
  console.error("Database initialization failed:", err);
  process.exit(1);
});
