// Reviews of bills made on the website.
//
// Default: each review is committed straight into the repository
// (web/data/reviews.json) through the GitHub API, so reviews live with the code.
// That needs a GitHub token once per browser (a fine-grained token limited to
// this repository, Contents: read and write). It's kept only in this browser
// (localStorage) and sent only to api.github.com.
//
// Optional: if web/data/site_config.json names a review_endpoint (a Google Apps
// Script, see review-backend/), reviews go there instead and need no token.

export const REPO = process.env.NEXT_PUBLIC_REPO || "tusandia/ca-dv-law-index-";
const PATH = "web/data/reviews.json";
const BRANCH = "main";
const KEY = "dvindex_review_token";
const API = "https://api.github.com";

export function getToken() {
  try { return window.localStorage.getItem(KEY) || ""; } catch { return ""; }
}
export function setToken(t) {
  try { t ? window.localStorage.setItem(KEY, t) : window.localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}

async function gh(path, token, opts = {}) {
  const r = await fetch(API + path, {
    ...opts,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(opts.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!r.ok) {
    const msg = await r.text().catch(() => "");
    const err = new Error(`GitHub ${r.status}: ${msg.slice(0, 200)}`);
    err.status = r.status;
    throw err;
  }
  return r.json();
}

/** Check a token: returns the GitHub login, or throws with a plain reason. */
export async function checkToken(token) {
  const repo = await gh(`/repos/${REPO}`, token).catch((e) => {
    throw new Error(e.status === 401 ? "That token isn't valid. Check it was copied in full."
      : e.status === 404 ? `That token can't see ${REPO}. Give it access to this repository.` : e.message);
  });
  if (!repo.permissions?.push) {
    throw new Error("That token can read the repository but not save to it. Give it Contents: read and write.");
  }
  const user = await gh("/user", token).catch(() => ({ login: "" }));
  return user.login || "reviewer";
}

const decode = (b64) => {
  const bin = atob(b64.replace(/\n/g, ""));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};
const encode = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};

/** Append one review to reviews.json in the repository (retries once on a conflict). */
export async function saveReview(token, review, attempt = 0) {
  const file = await gh(`/repos/${REPO}/contents/${PATH}?ref=${BRANCH}`, token).catch((e) => {
    if (e.status === 404) return null;   // first review ever: the file is created
    throw e;
  });
  const list = file ? JSON.parse(decode(file.content) || "[]") : [];
  list.push(review);
  const body = {
    message: `Review: ${review.m} ${review.from} -> ${review.to}`,
    content: encode(JSON.stringify(list, null, 1) + "\n"),
    branch: BRANCH,
    ...(file ? { sha: file.sha } : {}),
  };
  try {
    await gh(`/repos/${REPO}/contents/${PATH}`, token, { method: "PUT", body: JSON.stringify(body) });
  } catch (e) {
    if ((e.status === 409 || e.status === 422) && attempt === 0) return saveReview(token, review, 1); // someone saved first
    throw e;
  }
  return list;
}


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
    groups: r.groups ? String(r.groups).split(";").filter(Boolean) : null,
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
