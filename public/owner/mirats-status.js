(function () {
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  function mount() {
    const host = document.querySelector("#awSettings");
    if (!host || document.querySelector("#miratsAdminCard")) return false;

    const card = document.createElement("section");
    card.id = "miratsAdminCard";
    card.style.cssText = "grid-column:1/-1;padding:18px;border:1px solid #dce8df;border-radius:14px;margin-top:18px;background:#f8fbf9";
    card.innerHTML = [
      '<h3>Mirats DIY · provider connection</h3>',
      '<p class="muted">Read-only connection status. Survey launches and member rewards remain disabled until provider approval and independently verifiable completion/revenue handling are implemented.</p>',
      '<p id="miratsAdminStatus" class="status" role="status" aria-live="polite">Loading provider status…</p>',
      '<div id="miratsAdminDetails" class="muted"></div>',
      '<button id="miratsAdminRefresh" type="button">Refresh Mirats status</button>'
    ].join("");

    host.appendChild(card);
    const status = card.querySelector("#miratsAdminStatus");
    const details = card.querySelector("#miratsAdminDetails");
    const refresh = async () => {
      status.textContent = "Checking Mirats configuration…";
      details.textContent = "";
      try {
        const response = await fetch("/api/admin/mirats-status", {
          headers: { Authorization: "Bearer " + (window.workhubToken || "") },
          cache: "no-store"
        });
        // The admin console's token is a top-level lexical variable in index.html.
        // Read it through the same page scope without copying or persisting credentials.
        if (typeof token !== "undefined") {
          // Re-issue with the current in-memory admin session.
          const retry = await fetch("/api/admin/mirats-status", {
            headers: { Authorization: "Bearer " + token },
            cache: "no-store"
          });
          const data = await retry.json().catch(() => ({}));
          if (!retry.ok) throw new Error(data.error || "Could not read provider status.");
          render(data);
          return;
        }
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Admin sign-in is required.");
        render(data);
      } catch (error) {
        status.textContent = error.message || "Mirats status is temporarily unavailable.";
      }
    };
    function render(data) {
      status.textContent = "Status: " + String(data.status || "unknown").replace(/_/g, " ") +
        " · " + (data.canLaunch ? "Launch enabled" : "Launch disabled");
      const configured = data.secretsConfigured || {};
      const items = [
        ["Publisher approval", data.approved ? "Confirmed in configuration" : "Not confirmed"],
        ["Provider switch", data.enabled ? "On" : "Off"],
        ["Redirect endpoint", configured.redirectBase ? "Configured" : "Missing"],
        ["Redirect secret", configured.redirectSecret ? "Configured (value hidden)" : "Missing"],
        ["Survey launch URL", configured.surveyLaunchUrl ? "Configured" : "Missing"]
      ];
      details.innerHTML = "<ul>" + items.map(item => "<li><strong>" + esc(item[0]) +
        ":</strong> " + esc(item[1]) + "</li>").join("") + "</ul>" +
        "<p><strong>Outcome codes:</strong> Complete 10 · Terminate 20 · Quality terminate 30 · Quota full 40</p>" +
        "<p>" + esc(data.message || "No additional status information.") + "</p>";
    }
    refresh.addEventListener("click", refresh);
    refresh();
    return true;
  }

  if (!mount()) {
    const observer = new MutationObserver(() => {
      if (mount()) observer.disconnect();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
})();