"use client";

import { useEffect, useMemo, useState } from "react";
import { REPO, checkToken, clientId, combineReviews, fetchVisitorReviews, getToken, normalizeVisitor, saveReview, setToken,
  submitVisitorReview } from "@/lib/reviews";
import { AREA_NAMES, ICONS, IDS, ID_NAME, fmtDate } from "@/lib/labels";

const STAGES = ["Introduced", "Amended", "Enrolled", "Chaptered"];
const stageOf = (v) => (v === "Chaptered" ? 4 : v === "Enrolled" ? 3 : v.startsWith("Amended") ? 2 : 1);
const hasIds = (b, ids) => [...ids].every((i) => b.p.includes(i));

function IdentityPicker({ bills, ids, toggle, related }) {
  const sel = IDS.filter((i) => ids.has(i.id));
  const n = bills.filter((b) => hasIds(b, ids)).length;
  const rel = sel.length === 1 ? related[sel[0].id] || [] : [];
  const url = (m) => bills.find((b) => b.m === m)?.u;
  return (
    <section className="ids" aria-labelledby="ids-h">
      <h2 id="ids-h">Who a law reaches</h2>
      <p>
        Pick one identity, or several to see laws that reach all of them at once. A bill counts only when its own
        text uses that group&apos;s language, so some groups are small. The number on each button is how many bills
        you would see if you added it.
      </p>
      <p>
        No bill this session names a religion, an ethnicity or a South Asian language, so bills can&apos;t be sorted
        by community. For Muslim and South Asian survivors, advocates most often raise immigration and VAWA, language
        access, faith, and forced marriage (under Woman). None of these is unique to those communities.
      </p>
      <div className="id-grid">
        {IDS.map((i) => {
          const on = ids.has(i.id);
          const next = new Set(ids).add(i.id);
          const count = bills.filter((b) => hasIds(b, next)).length;
          return (
            <button key={i.id} type="button" className="id-btn" aria-pressed={on} disabled={!on && count === 0}
              aria-label={`${i.long}: ${count} bills`} onClick={() => toggle(i.id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[i.id] }} />
              <span className="id-name">{i.name}</span>
              <span className="id-n">{count}</span>
            </button>
          );
        })}
      </div>
      {sel.length > 0 && (
        <div className="id-summary">
          <h3>{sel.map((i) => i.long).join(" + ")}: {n} bill{n === 1 ? "" : "s"}</h3>
          {sel.map((i) => (
            <p key={i.id}>
              <b>{i.name}</b> covers {i.def.charAt(0).toLowerCase() + i.def.slice(1)}{" "}
              {i.note && <span className="note">{i.note}</span>}
            </p>
          ))}
          {rel.length > 0 && (
            <>
              <p><b>Worth a look, not in the index:</b></p>
              {rel.map((r) => (
                <p key={r.m}>
                  <span className="measure">{url(r.m) ? <a href={url(r.m)} target="_blank" rel="noopener">{r.m}</a> : r.m}</span>{" "}
                  {r.note}
                </p>
              ))}
            </>
          )}
          <p><a href="#bills">See the bills ↓</a></p>
        </div>
      )}
    </section>
  );
}

function AreaBars({ bills, area, setArea }) {
  const rows = useMemo(() => {
    const c = {};
    bills.forEach((b) => b.a.forEach((a) => {
      c[a] = c[a] || { d: 0, n: 0 };
      c[a][b.l === "direct" ? "d" : "n"]++;
    }));
    return Object.entries(c).sort((x, y) => y[1].d + y[1].n - (x[1].d + x[1].n));
  }, [bills]);
  const max = Math.max(1, ...rows.map(([, c]) => c.d + c.n));
  return (
    <section className="areas" aria-labelledby="areas-h">
      <div className="areas-head">
        <h2 id="areas-h">Impact areas</h2>
        <div className="legend">
          <span><i style={{ background: "var(--accent)" }} />Direct</span>
          <span><i style={{ background: "var(--indirect)" }} />Indirect</span>
          <span>Select an area to filter</span>
        </div>
      </div>
      <div className="bars">
        {rows.map(([a, c]) => {
          const t = c.d + c.n;
          return (
            <button key={a} type="button" className="bar" aria-pressed={area === a} title={`${c.d} direct, ${c.n} indirect`}
              onClick={() => setArea(area === a ? null : a)}>
              <span className="bar-name">{AREA_NAMES[a] || a}</span>
              <span className="bar-track" style={{ width: `${((t / max) * 100).toFixed(1)}%` }}>
                <i className="d" style={{ width: `${(c.d / t) * 100}%` }} />
                <i className="n" style={{ width: `${(c.n / t) * 100}%` }} />
              </span>
              <span className="bar-num">{t}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// Highlight the matched words inside the quoted passage.
function Quote({ q, w }) {
  const i = w ? q.toLowerCase().indexOf(w.toLowerCase()) : -1;
  if (i < 0) return <>“{q}”</>;
  return <>“{q.slice(0, i)}<mark>{q.slice(i, i + w.length)}</mark>{q.slice(i + w.length)}”</>;
}

function WhyForIdentity({ b, ids }) {
  const sel = IDS.filter((i) => ids.has(i.id));
  if (!sel.length) return null;
  const changes = b.a.map((a) => AREA_NAMES[a] || a);
  return (
    <div className="why-id">
      {sel.map((i) => {
        const r = (b.rs || {})[i.id];
        const hit = r && typeof r === "object" ? r : r ? { q: r, w: "" } : null;
        return (
          <p key={i.id}>
            <b>Why it&apos;s listed under {i.long}:</b>{" "}
            {hit ? (
              <>
                the bill says <Quote q={hit.q} w={hit.w} />
              </>
            ) : b.rv && !(b.toolP || []).includes(i.id) ? (
              <>added by review.</>
            ) : (
              <>its text uses this group&apos;s language.</>
            )}
            {changes.length > 0 && (
              <> What it changes: <b>{changes.slice(0, -1).join(", ")}{changes.length > 1 ? " and " : ""}{changes[changes.length - 1]}</b>.</>
            )}
          </p>
        );
      })}
    </div>
  );
}

function ReviewForm({ b, onSave, onCancel }) {
  const [to, setTo] = useState(b.l);   // starts on the current label
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [trap, setTrap] = useState("");
  const [groups, setGroups] = useState(() => new Set(b.p));
  const flip = (id) => setGroups((g) => { const n = new Set(g); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const [needKey, setNeedKey] = useState(false);
  const [key, setKey] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    const sameGroups = groups.size === b.p.length && b.p.every((g) => groups.has(g));
    if (to === b.l && sameGroups && !why.trim()) {
      setErr("Nothing to save yet: change the label, change who it applies to, or add a comment.");
      return;
    }
    setBusy(true); setErr("");
    try {
      if (needKey) { await checkToken(key.trim()); setToken(key.trim()); setNeedKey(false); setKey(""); }
      await onSave(b, to, why.trim(), trap, IDS.map((i) => i.id).filter((id) => groups.has(id)));
    } catch (x) {
      if (x.code === "NEED_KEY") setNeedKey(true);
      else setErr(`Not saved: ${x.message}`);
      setBusy(false);
    }
  };
  return (
    <form className="review-form" onSubmit={submit}>
      <fieldset>
        <legend>Your label for {b.m}</legend>
        {["direct", "indirect", "none"].map((v) => (
          <label key={v} className="review-opt">
            <input type="radio" name={`rv-${b.id}`} value={v} checked={to === v} onChange={() => setTo(v)} />
            <span className={`pill ${v}`}>{v}</span>
            {v === (b.tool || b.l) && <span className="review-hint">tool&apos;s label</span>}
            {v === b.l && v !== (b.tool || b.l) && <span className="review-hint">current</span>}
          </label>
        ))}
      </fieldset>
      <fieldset className="review-groups">
        <legend>Who does it apply to? <span className="review-hint">(tick all that apply; pre-filled with the tool&apos;s tags)</span></legend>
        {IDS.map((i) => (
          <label key={i.id} className="review-group">
            <input type="checkbox" checked={groups.has(i.id)} onChange={() => flip(i.id)} />
            <span>{i.name}</span>
          </label>
        ))}
      </fieldset>
      <label className="review-why">
        <span>Comment <span className="review-hint">(optional; used to improve the weighting, not shown on the site)</span></span>
        <textarea rows={3} maxLength={1000} value={why} onChange={(e) => setWhy(e.target.value)} id={`rv-why-${b.id}`}
          placeholder="Why? e.g. Workplace-violence order, not a domestic relationship." />
      </label>
      <label className="visually-hidden" aria-hidden="true">Website
        <input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} name="website" />
      </label>
      {needKey && (
        <div className="review-key">
          <p><b>One-time step:</b> reviews are saved into the project&apos;s code on GitHub ({REPO}), so this browser needs
            a GitHub key once. After that, every review just saves.</p>
          <ol>
            <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub → new fine-grained token</a>.</li>
            <li>Repository access: <b>Only select repositories</b> → {REPO.split("/")[1]}.</li>
            <li>Permissions → Repository → <b>Contents: Read and write</b>. Nothing else.</li>
            <li>Generate it, copy it, and paste it below. It stays in this browser.</li>
          </ol>
          <input type="password" autoComplete="off" placeholder="github_pat_…" aria-label="GitHub key"
            value={key} onChange={(e) => setKey(e.target.value)} />
        </div>
      )}
      {err && <p className="review-err" role="alert">{err}</p>}
      <div className="review-actions">
        <button type="submit" className="btn-primary" disabled={busy || (needKey && !key.trim())}>{busy ? "Saving…" : "Save review"}</button>
        <button type="button" className="btn-plain" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </form>
  );
}

const quoteList = (xs) => xs.map((x, i) => <span key={x}>{i ? ", " : ""}&ldquo;{x}&rdquo;</span>);

// Why the tool called this bill indirect: the rule that fired, in plain language.
function WhyIndirect({ b }) {
  const w = b.why;
  if (!w || (b.tool || b.l) !== "indirect" || w.rule === "direct") return null;
  let body;
  if (w.rule === "strong_area") {
    const areas = [...new Set(w.strong.map(([, a]) => AREA_NAMES[a] || a))];
    body = <>it doesn&apos;t name domestic violence, but it uses wording that on its own marks a law survivors rely on:{" "}
      {quoteList(w.strong.map(([t]) => t))} ({areas.join(", ")}).</>;
  } else {
    const byArea = {};
    for (const [t, a] of w.areas) (byArea[a] = byArea[a] || []).push(t);
    const ranked = Object.entries(byArea).sort((x, y) => y[1].length - x[1].length);
    const top = ranked.slice(0, 3), more = ranked.length - top.length;
    const parts = top.map(([a, ts], i) => (
      <span key={a}>{i ? (i === top.length - 1 && !more ? " and " : ", ") : ""}<b>{AREA_NAMES[a] || a}</b> ({quoteList(ts.slice(0, 3))})</span>
    ));
    if (more) parts.push(<span key="more">, and {more} more area{more > 1 ? "s" : ""}</span>);
    body = <>it doesn&apos;t name domestic violence, but it changes {parts}, and it uses victim or safety language
      ({quoteList([...new Set(w.anchors.map(([t]) => t))].slice(0, 4))}), adding up to {w.total} where {w.needed} is needed.</>;
  }
  return (
    <div className="why-indirect">
      <p><b>Why indirect:</b> {body}</p>
      {w.quote && <p className="why-quote">The bill says <Quote q={w.quote.q} w={w.quote.w} /></p>}
      {b.rv && b.l !== "indirect" && <p className="review-hint">This was the tool&apos;s reason; a review has since changed the label.</p>}
    </div>
  );
}

function Bill({ b, ids, reviewer, onSave }) {
  const st = stageOf(b.v);
  const law = b.v === "Chaptered";
  const [open, setOpen] = useState(false);
  return (
    <article className={`bill ${b.rv && b.l === "none" ? "excluded" : ""}`}>
      <div className="bill-top">
        <span className="measure"><a href={b.u} target="_blank" rel="noopener">{b.m}</a></span>
        <span className={`pill ${b.l}`}>{b.l}</span>
        {b.rv && <span className="reviewed-tag" title={`Tool's label: ${b.tool}`}>reviewed</span>}
        <span className="subject">{b.s || b.t}</span>
        {reviewer && !open && (
          <button type="button" className="btn-review" onClick={() => setOpen(true)}>{b.rv ? "Change review" : "Review"}</button>
        )}
      </div>
      {b.rv && (
        <p className="review-note">
          <b>Reviewed {fmtDate(b.rv.date)}:</b>{" "}
          {b.rv.to === b.rv.from ? `confirmed ${b.rv.to}` : `${b.rv.from} → ${b.rv.to}`}.
          {b.tool !== b.l && <span className="review-hint"> The tool says {b.tool}.</span>}
        </p>
      )}
      {open && <ReviewForm b={b} onCancel={() => setOpen(false)} onSave={async (...a) => { await onSave(...a); setOpen(false); }} />}
      <div className="bill-meta">
        <span className={`stage ${law ? "law" : ""}`} title={STAGES.slice(0, st).join(" → ")}>
          <span className="stage-track">{STAGES.map((_, i) => <i key={i} className={i < st ? "on" : ""} />)}</span>
          <span className="stage-label">{law ? "Became law" : `Last version: ${b.v}`}</span>
        </span>
        <span>{fmtDate(b.d)}</span>
        {b.session && <span>{b.session}</span>}
      </div>
      <div className="tags">
        {b.a.map((a) => <span key={a} className="tag">{AREA_NAMES[a] || a}</span>)}
        {b.p.map((p) => <span key={p} className="tag pop">{ID_NAME[p] || p}</span>)}
      </div>
      <WhyIndirect b={b} />
      <WhyForIdentity b={b} ids={ids} />
      <details>
        <summary>Summary and why it was flagged</summary>
        <p className="digest">{b.x}</p>
        <p className="title-line">{b.t}</p>
        <p className="why">Matched: {b.k.map((k) => <code key={k}>{k}</code>)}</p>
        {Object.keys(b.rs || {}).length > 0 && (
          <div className="where">
            {Object.entries(b.rs).map(([r, t]) => <p key={r}><b>{ID_NAME[r] || r}:</b> <span>{t.q || t}</span></p>)}
          </div>
        )}
      </details>
    </article>
  );
}

export default function CaliforniaExplorer({ bills: toolBills, related, reviews = [], visitorReviews = [], endpoint = "" }) {
  const [saved, setSaved] = useState(reviews);
  const [visitor, setVisitor] = useState(() => normalizeVisitor(visitorReviews));
  useEffect(() => {   // the latest visitor reviews, straight from the sheet
    if (!endpoint) return;
    fetchVisitorReviews(endpoint).then(setVisitor).catch(() => { /* keep the copy built into the page */ });
  }, [endpoint]);
  const [rvStatus, setRvStatus] = useState("");
  const [showExcluded, setShowExcluded] = useState(false);
  const onSave = async (b, to, why, trap = "", groups = null) => {
    const now = new Date().toISOString();
    if (!endpoint) {   // default: commit the review into the repository
      const token = getToken();
      if (!token) { const e = new Error("a GitHub key is needed once"); e.code = "NEED_KEY"; throw e; }
      const review = { id: b.id, m: b.m, from: b.tool || b.l, to, why, date: now.slice(0, 10), time: now, terms: b.k,
                       groups, tool_groups: b.toolP || b.p };
      try {
        setSaved(await saveReview(token, review));
      } catch (x) {
        if (x.status === 401 || x.status === 403 || x.status === 404) {   // key expired or revoked
          setToken(""); const e = new Error("the GitHub key no longer works"); e.code = "NEED_KEY"; throw e;
        }
        throw x;
      }
      setRvStatus(`Saved: ${b.m} is now listed as ${to}. Other devices see it after the site updates, in about two minutes.`);
      return;
    }
    const review = { id: b.id, m: b.m, from: b.tool || b.l, to, why, client: clientId(), website: trap,
                     groups: (groups || []).join(";"), tool_groups: (b.toolP || b.p).join(";") };
    await submitVisitorReview(endpoint, review);
    setVisitor((v) => [...v, { ...review, time: now, date: now.slice(0, 10), by: "visitor" }]);
    setRvStatus(`Thanks. ${b.m} is now listed as ${to}.`);
  };
  const latest = useMemo(() => combineReviews(saved, visitor), [saved, visitor]);
  const all = useMemo(() => toolBills.map((b) => {
    const r = latest[b.id];
    if (!r) return { ...b, tool: b.l, toolP: b.p };
    const g = Array.isArray(r.groups) ? r.groups : r.groups ? String(r.groups).split(";").filter(Boolean) : null;
    return { ...b, l: r.to, tool: b.l, rv: r, toolP: b.p, p: g || b.p };
  }), [toolBills, latest]);
  const excluded = all.filter((b) => b.l === "none");
  const bills = showExcluded ? all : all.filter((b) => b.l !== "none");
  const [q, setQ] = useState("");
  const [label, setLabel] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("score");
  const [area, setArea] = useState(null);
  const [ids, setIds] = useState(() => new Set());

  const toggle = (id) => setIds((s) => {
    const n = new Set(s);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });
  const clear = () => { setQ(""); setLabel("all"); setStatus("all"); setArea(null); setIds(new Set()); };

  const rows = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const out = bills.filter((b) => {
      if (label !== "all" && b.l !== label) return false;
      if (status === "law" && b.v !== "Chaptered") return false;
      if (status === "not" && b.v === "Chaptered") return false;
      if (!hasIds(b, ids)) return false;
      if (area && !b.a.includes(area)) return false;
      if (words.length) {
        const hay = `${b.m} ${b.m.replace(" ", "")} ${b.s} ${b.t} ${b.x}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    const num = (m) => { const [k, n] = m.split(" "); return [k, +n]; };
    return out.sort(sort === "date" ? (a, b) => b.d.localeCompare(a.d)
      : sort === "measure" ? (a, b) => { const [ka, na] = num(a.m), [kb, nb] = num(b.m); return ka.localeCompare(kb) || na - nb; }
      : (a, b) => (a.l === b.l ? 0 : a.l === "direct" ? -1 : 1) || b.sc - a.sc);
  }, [bills, q, label, status, sort, area, ids]);

  const filtered = q || label !== "all" || status !== "all" || ids.size || area;
  return (
    <>
      <IdentityPicker bills={bills} ids={ids} toggle={toggle} related={related} />
      <AreaBars bills={bills} area={area} setArea={setArea} />
      <section aria-label="Bills" id="bills">
        {rvStatus && <p className="review-status" role="status">{rvStatus}</p>}
        <div className="filters">
          <input type="search" aria-label="Search bills" placeholder="Search bill number, subject or summary"
            autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="seg" role="group" aria-label="Relevance">
            {["all", "direct", "indirect"].map((v) => (
              <button key={v} type="button" aria-pressed={label === v} onClick={() => setLabel(v)}>
                {v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Any status</option>
            <option value="law">Became law</option>
            <option value="not">Did not become law</option>
          </select>
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="score">Sort: strongest match</option>
            <option value="date">Sort: latest action</option>
            <option value="measure">Sort: bill number</option>
          </select>
          <span className="count">
            {rows.length} of {bills.length} bills
            {ids.size > 0 && ` reaching ${[...ids].map((i) => ID_NAME[i]).join(" + ")}`}
            {filtered ? <> · <button type="button" className="clear" onClick={clear}>Clear filters</button></> : null}
            {excluded.length > 0 && (
              <> · <button type="button" className="clear" onClick={() => setShowExcluded((v) => !v)}>
                {showExcluded ? "Hide" : "Show"} {excluded.length} excluded by review</button></>
            )}
          </span>
        </div>
        <div className="list">
          {rows.length ? rows.map((b) => <Bill key={b.id || b.m} b={b} ids={ids} reviewer onSave={onSave} />)
            : <p className="empty">No flagged bills match these filters. Try fewer identities or clear the filters.</p>}
        </div>
      </section>
    </>
  );
}
