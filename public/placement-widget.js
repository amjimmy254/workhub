(function () {
  "use strict";
  var script = document.currentScript;
  if (!script) return;
  var token = String(script.getAttribute("data-placement-token") || "");
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return;

  var root = document.createElement("section");
  root.setAttribute("aria-label", "Sponsored campaign opportunity");
  root.style.cssText = "box-sizing:border-box;max-width:100%;padding:18px;border:1px solid #dce6eb;border-radius:14px;background:#fff;color:#203447;font:14px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 5px 18px rgba(32,52,71,.06)";
  var label = document.createElement("div");
  label.textContent = "SPONSORED OPPORTUNITY";
  label.style.cssText = "margin:0 0 8px;color:#327c70;font-size:10px;font-weight:800;letter-spacing:.12em";
  var title = document.createElement("h2");
  title.style.cssText = "margin:0 0 8px;font-size:19px;line-height:1.3;color:#203447";
  var summary = document.createElement("p");
  summary.style.cssText = "margin:0 0 14px;color:#526879";
  var link = document.createElement("a");
  link.textContent = "View opportunity";
  link.rel = "noopener noreferrer";
  link.style.cssText = "display:inline-block;padding:10px 15px;border-radius:8px;background:#315f7d;color:#fff;text-decoration:none;font-weight:700";
  root.append(label, title, summary, link);
  script.insertAdjacentElement("beforebegin", root);

  fetch("https://workhub.co.ke/api/public/placement-widget/" + encodeURIComponent(token), {
    method: "GET",
    mode: "cors",
    credentials: "omit",
    referrerPolicy: "strict-origin-when-cross-origin"
  }).then(function (response) {
    if (!response.ok) throw new Error("Placement unavailable");
    return response.json();
  }).then(function (data) {
    title.textContent = String(data.campaignName || "Campaign opportunity");
    summary.textContent = String(data.actionSummary || "View the campaign details.");
    link.href = String(data.clickUrl || "");
    if (!link.href) throw new Error("Missing destination");
  }).catch(function () {
    root.textContent = "This sponsored opportunity is currently unavailable.";
    root.style.color = "#647889";
  });
}());
