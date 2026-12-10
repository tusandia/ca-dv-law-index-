/**
 * Receives bill reviews from the California DV Law Index website and stores
 * them in this Google Sheet (tab "reviews"). Also serves them back, so the
 * site can show every visitor the current labels.
 *
 * Setup: see review-backend/README.md in the repository.
 *
 * POST  {id, m, from, to, why, client, groups, tool_groups, website} -> appends one row
 * GET                                              -> all rows as JSON
 *
 * Everything stored here is published on the site. Don't collect anything
 * else (no names, emails or IP addresses).
 */

const SHEET = 'reviews';
const HEADER = ['time', 'id', 'm', 'from', 'to', 'why', 'client', 'groups', 'tool_groups'];
const LABELS = ['direct', 'indirect', 'none'];

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(SHEET);
  if (!s) {
    s = ss.insertSheet(SHEET);
    s.appendRow(HEADER);
    s.setFrozenRows(1);
  }
  return s;
}

// Text that starts with = + - or @ would run as a spreadsheet formula. Store it as text.
function safe_(v, max) {
  const t = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').slice(0, max);
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  let d;
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return out_({ ok: false, error: 'bad json' }); }
  if (d.website) return out_({ ok: true });                        // honeypot: bots fill hidden fields
  const valid = /^\d{9}(AB|SB)\d{1,4}$/.test(d.id || '') &&
                LABELS.indexOf(d.to) >= 0 && LABELS.indexOf(d.from) >= 0;
  if (!valid) return out_({ ok: false, error: 'invalid review' });
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet_().appendRow([new Date().toISOString(), d.id, safe_(d.m, 12), d.from, d.to,
                        safe_(d.why, 1000), safe_(d.client, 40), safe_(d.groups, 300), safe_(d.tool_groups, 300)]);
  } finally {
    lock.releaseLock();
  }
  return out_({ ok: true });
}

function doGet() {
  const values = sheet_().getDataRange().getValues();
  const head = values.shift();
  const rows = values.map(function (r) {
    const o = {};
    head.forEach(function (k, i) { o[k] = r[i] instanceof Date ? r[i].toISOString() : String(r[i]); });
    if (o.why && o.why.charAt(0) === "'") o.why = o.why.slice(1);
    return o;
  });
  return out_(rows);
}
