const $ = (selector) => document.querySelector(selector);

// The public document contains only the invitation form. The private document
// is delivered by the server only after the visitor session is authenticated.
const unlockForm = $("#unlock-form");
if (unlockForm) {
  unlockForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const error = $("#gate-error");
    const button = unlockForm.querySelector('button[type="submit"]');
    error.textContent = "";
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    try {
      const response = await fetch("/api/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ password: $("#access-password").value })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Unable to unlock the portal.");
      window.location.replace("/");
    } catch (errorValue) {
      error.textContent = errorValue.message || "Unable to unlock the portal. Please try again.";
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  });
}

const logoutButton = $("#logout");
if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    try {
      await fetch("/api/logout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store"
      });
    } finally {
      window.location.replace("/");
    }
  });
}

const applicationForm = $("#application-form");
if (applicationForm) {
  applicationForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = $("#submit-message");
    if (!$("#consent").checked) return;
    const formData = new FormData(applicationForm);
    const body = { name: formData.get("name"), email: formData.get("email"), answers: {} };
    for (const [key, value] of formData.entries()) {
      if (!["name", "email"].includes(key)) body.answers[key] = value;
    }
    message.textContent = "Sending your introduction…";
    try {
      const response = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(body)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Submission failed. Please try again.");
      applicationForm.reset();
      message.textContent = "Thank you. Your introduction has been submitted privately.";
    } catch (errorValue) {
      message.textContent = errorValue.message || "Submission failed. Please try again.";
    }
  });
}

const adminDialog = $("#admin-dialog");
const adminToggle = $("#admin-toggle");
if (adminDialog && adminToggle) {
  adminToggle.addEventListener("click", () => adminDialog.showModal());
  const adminForm = $("#admin-login-form");
  if (adminForm) {
    adminForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      $("#admin-error").textContent = "";
      try {
        const response = await fetch("/api/admin-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ password: $("#admin-password").value })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Sign-in failed.");
        const listResponse = await fetch("/api/applications", {
          credentials: "same-origin",
          cache: "no-store"
        });
        if (!listResponse.ok) throw new Error("Could not load applications.");
        const rows = await listResponse.json();
        $("#application-list").replaceChildren();
        if (!rows.length) $("#application-list").textContent = "No applications have been submitted yet.";
        for (const row of rows) {
          const article = document.createElement("article");
          article.className = "application-card";
          const heading = document.createElement("h3");
          heading.textContent = `${row.applicant_name} · ${new Date(row.submitted_at).toLocaleString()}`;
          const details = document.createElement("pre");
          details.textContent = JSON.stringify({ email: row.applicant_email, ...row.answers }, null, 2);
          article.append(heading, details);
          $("#application-list").append(article);
        }
      } catch (errorValue) {
        $("#admin-error").textContent = errorValue.message || "Sign-in failed.";
      }
    });
  }
}
