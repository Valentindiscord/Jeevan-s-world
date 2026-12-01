const $ = (s) => document.querySelector(s);
const gate = $("#gate");
const site = $("#site");
const unlockForm = $("#unlock-form");
const gateError = $("#gate-error");

// Start in the locked state so private content is never briefly displayed
// while the server checks whether this browser has an authenticated session.
gate.hidden = false;
site.hidden = true;

async function refreshSession() {
  try {
    const r = await fetch("/api/session");
    const state = await r.json();
    gate.hidden = state.visitor;
    site.hidden = !state.visitor;
  } catch {
    gate.hidden = false;
    site.hidden = true;
  }
}
refreshSession();

unlockForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  gateError.textContent = "";
  const password = $("#access-password").value;
  try {
    const r = await fetch("/api/unlock", {
      method: "POST", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({password})
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || "Unable to unlock the portal.");
    await refreshSession();
    window.scrollTo(0,0);
  } catch (err) { gateError.textContent = err.message; }
});

$("#logout").addEventListener("click", async () => {
  await fetch("/api/logout", {method:"POST"});
  await refreshSession();
  window.scrollTo(0,0);
});

$("#application-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const message = $("#submit-message");
  if (!$("#consent").checked) return;
  const fd = new FormData(form);
  const body = {name:fd.get("name"), email:fd.get("email"), answers:{}};
  for (const [key,value] of fd.entries()) {
    if (!["name","email"].includes(key)) body.answers[key] = value;
  }
  message.textContent = "Sending your introduction…";
  try {
    const r = await fetch("/api/submit", {
      method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || "Submission failed. Please try again.");
    form.reset();
    message.textContent = "Thank you. Your introduction has been submitted privately.";
  } catch (err) { message.textContent = err.message; }
});

const adminDialog = $("#admin-dialog");
$("#admin-toggle").addEventListener("click", () => adminDialog.showModal());
$("#admin-login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#admin-error").textContent = "";
  try {
    const r = await fetch("/api/admin-login", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({password:$("#admin-password").value})
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || "Sign-in failed.");
    const list = await fetch("/api/applications");
    if (!list.ok) throw new Error("Could not load applications.");
    const rows = await list.json();
    $("#application-list").innerHTML = "";
    if (!rows.length) $("#application-list").textContent = "No applications have been submitted yet.";
    for (const row of rows) {
      const article = document.createElement("article");
      article.className = "application-card";
      const heading = document.createElement("h3");
      heading.textContent = `${row.applicant_name} · ${new Date(row.submitted_at).toLocaleString()}`;
      const details = document.createElement("pre");
      details.textContent = JSON.stringify({email:row.applicant_email, ...row.answers}, null, 2);
      article.append(heading, details);
      $("#application-list").append(article);
    }
  } catch (err) { $("#admin-error").textContent = err.message; }
});
