// Reviews of bills made on the website. Visitors' reviews are stored in a
// Google Sheet through a small Apps Script web app (review-backend/), whose
// address is in web/data/site_config.json. web/data/reviews.json holds older
// reviews saved straight to the repository; they still count and take precedence.

/** The latest review for each bill id. */
export function latestReviews(list) {
  const out = {};
  for (const r of list || []) if (r && r.id) out[r.id] = r;   // later entries win
  return out;
}

// ---------- Visitor reviews (anyone; stored in the owner's Google Sheet) ----------

/** A random id for this browser, so repeat reviews from one visitor can be grouped. Not personal data. */
export function clientId() {
  try {
    let id = window.localStorage.getItem("dvindex_client");
    if (!id) { id = Math.random().toString(36).slice(2, 12); window.localStorage.setItem("dvindex_client", id); }
    return id;
  } catch { return ""; }
}

/** Normalize rows from the sheet (or visitor_reviews.json) to the review shape. */
export function normalizeVisitor(rows) {
  return (rows || []).filter((r) => r && r.id && r.to).map((r) => ({
    id: String(r.id), m: String(r.m || ""), from: String(r.from || ""), to: String(r.to),
    why: String(r.why || ""), time: String(r.time || r.date || ""), date: String(r.time || r.date || "").slice(0, 10),
    by: "visitor", client: String(r.client || ""),
  }));
}

export async function fetchVisitorReviews(endpoint) {
  const r = await fetch(endpoint, { cache: "no-store" });
  if (!r.ok) throw new Error(`reviews ${r.status}`);
  return normalizeVisitor(await r.json());
}

const WAIT_MS = 8000;
export async function submitVisitorReview(endpoint, review) {
  let last = 0;
  try { last = +window.localStorage.getItem("dvindex_last_review") || 0; } catch { /* ignore */ }
  if (Date.now() - last < WAIT_MS) throw new Error("Please wait a few seconds between reviews.");
  // text/plain keeps this a "simple" request, which Google Apps Script accepts from any site.
  const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
                                    body: JSON.stringify(review) });
  const res = await r.json().catch(() => ({}));
  if (!r.ok || !res.ok) throw new Error(res.error || `the review service answered ${r.status}`);
  try { window.localStorage.setItem("dvindex_last_review", String(Date.now())); } catch { /* ignore */ }
}

/**
 * The label that applies to each bill: the owner's latest review if there is one
 * (the owner can always correct a visitor), otherwise the latest visitor review.
 */
export function combineReviews(ownerList, visitorList) {
  const owner = latestReviews(ownerList);
  const visitor = latestReviews([...(visitorList || [])].sort((a, b) => (a.time || a.date).localeCompare(b.time || b.date)));
  const out = { ...visitor };
  for (const [id, r] of Object.entries(owner)) out[id] = { ...r, by: "owner" };
  return out;
}
