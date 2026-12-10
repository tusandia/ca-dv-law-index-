// Reviewer mode: save a reviewer's decision about a bill straight into the
// repository (web/data/reviews.json) through the GitHub API, so a static site
// can take edits without a server.
//
// The reviewer's GitHub token is kept only in this browser (localStorage) and
// sent only to api.github.com. Use a fine-grained token limited to this one
// repository with "Contents: read and write"; nothing else is needed.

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
