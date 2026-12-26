"use strict";

function stripMarkup(value) {
  return String(value || "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ").trim();
}

function inspectPageHtml(html, pathname) {
  const source = String(html || "").slice(0, 500000);
  const title = (source.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
  const description = (source.match(/<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']*)/i) ||
    source.match(/<meta\b[^>]*content=["']([^"']*)["'][^>]*name=["']description["']/i) || [])[1] || "";
  const headings = [...source.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(x => stripMarkup(x[1]));
  const visibleText = stripMarkup(source);
  const words = visibleText ? visibleText.split(/\s+/).length : 0;
  const anchorTags = [...source.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
  const links = anchorTags.map(x => stripMarkup(x[2])).filter(Boolean);
  const linkHrefs = anchorTags.map(x => (x[1].match(/\bhref\s*=\s*["']([^"']+)["']/i) || [])[1]).filter(Boolean);
  const images = [...source.matchAll(/<img\b([^>]*)>/gi)].map(x => x[1]);
  const forms = [...source.matchAll(/<form\b[\s\S]*?<\/form>/gi)].map(x => x[0]);
  const findings = [];
  const add = (code, priority, observation, impact, recommendation, evidence) => findings.push({
    code, priority, observation, humanImpact: impact, recommendation, evidence, path: pathname
  });

  if (!title.trim()) add("missing_page_title", "high", "The page has no readable browser title.",
    "Visitors may struggle to identify the page in browser tabs, bookmarks or search results.",
    "Write a short, descriptive title that explains the page's purpose.", "No <title> element was found.");
  else if (stripMarkup(title).length < 12) add("weak_page_title", "medium", "The browser title is unusually short.",
    "The page may be difficult to distinguish in tabs and search results.",
    "Expand the title to name the page and its main benefit.", "Title: " + stripMarkup(title).slice(0, 100));

  if (!description.trim()) add("missing_meta_description", "medium", "The page has no meta description.",
    "Search visitors may see an unhelpful automatically selected snippet.",
    "Add a concise, accurate description of what visitors can do on this page.", "No description meta tag was found.");

  if (!/<meta\b[^>]*name=["']viewport["']/i.test(source)) add("missing_mobile_viewport", "high",
    "The page does not declare a mobile viewport.",
    "The layout may render at desktop scale on phones, making reading and navigation harder.",
    "Add a responsive viewport meta tag and verify the page at narrow screen widths.", "No viewport meta tag was found.");

  if (!headings.length) add("missing_main_heading", "high", "The page has no H1 heading.",
    "Visitors may not immediately understand what the page is about.",
    "Add one clear main heading that describes the page's purpose.", "No H1 heading was found.");
  else if (headings.length > 1) add("multiple_main_headings", "low", "The page contains multiple H1 headings.",
    "The content hierarchy may be less clear to visitors and assistive technology users.",
    "Check whether one main H1 with supporting H2 headings would make the page easier to scan.",
    "Found " + headings.length + " H1 headings.");

  if (words < 90) add("very_little_page_content", "medium", "The page contains very little readable text.",
    "Visitors may not have enough information to understand the page or decide what to do next.",
    "Check whether the page needs clearer explanations, useful examples, requirements or next steps.",
    "Approximately " + words + " readable words detected; this is a review signal, not proof the page is incomplete.");

  const generic = links.filter(x => /^(click here|read more|learn more|here|more)$/i.test(x.trim()));
  if (generic.length) add("generic_link_labels", "low", "Some links use vague labels.",
    "Visitors using screen readers or scanning quickly may not know where those links lead.",
    "Replace generic link labels with destination-specific wording.", "Examples: " + generic.slice(0, 4).join(", "));

  const missingAlt = images.filter(attrs => !/\balt\s*=\s*["'][^"']*["']/i.test(attrs));
  if (missingAlt.length) add("images_without_alt", "medium", "Some images do not declare alternative text.",
    "People using screen readers may miss information conveyed by those images.",
    "Add meaningful alt text to informative images and empty alt text to purely decorative images.",
    missingAlt.length + " image elements without an alt attribute.");

  for (const form of forms) {
    const inputs = [...form.matchAll(/<(input|textarea|select)\b([^>]*)>/gi)].filter(x => !/type=["']hidden["']/i.test(x[2]));
    const unlabeled = inputs.filter(x => !/\baria-label=["'][^"']+["']/i.test(x[2]) && !/\bplaceholder=["'][^"']+["']/i.test(x[2]));
    if (unlabeled.length) add("form_controls_need_labels", "medium", "A form contains controls without an obvious accessible label.",
      "People may not understand what information a field expects, especially when using assistive technology.",
      "Give each input a visible associated label or an appropriate accessible name.",
      unlabeled.length + " form control(s) without a detected aria-label or placeholder; manual review is needed.");
  }

  if (/lorem ipsum|coming soon|placeholder content|todo:|replace this text/i.test(source)) {
    add("possible_placeholder_content", "high", "The page may contain unfinished placeholder wording.",
      "Visitors may interpret the page as incomplete and lose confidence in WORKHUB.",
      "Review the matching text and replace it with accurate, user-facing content or remove the unfinished section.",
      "A common placeholder phrase was detected in the page source.");
  }

  return { pathname, title: stripMarkup(title).slice(0, 160), wordCount: words, findingCount: findings.length, linkHrefs: linkHrefs.slice(0, 200), findings };
}

module.exports = { inspectPageHtml };
