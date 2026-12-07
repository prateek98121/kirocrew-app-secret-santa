import { jsxs as a, Fragment as R, jsx as e } from "react/jsx-runtime";
import { useAppApi as j, useNotify as N, useChatLauncher as H } from "@kirocrew/app-sdk";
import { PageHeader as M, EmptyState as I, Input as S, Btn as v, Badge as W, StatCard as z, Card as D, CardTitle as B } from "@kirocrew/app-sdk/ui";
import { useState as f, useCallback as G, useEffect as P, useMemo as F } from "react";
const L = `
.ss-root { display: grid; grid-template-columns: 280px 1fr; gap: 20px; padding: 0 24px 32px; min-height: 0; flex: 1; overflow: auto; }
@media (max-width: 860px) { .ss-root { grid-template-columns: 1fr; } }
.ss-side { display: flex; flex-direction: column; gap: 12px; }
.ss-list { display: flex; flex-direction: column; gap: 4px; }
.ss-group-row { text-align: left; display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 8px;
  border: 1px solid var(--border); background: var(--card); color: var(--text); cursor: pointer; }
.ss-group-row:hover { background: var(--bg-hover); }
.ss-group-row.is-active { border-color: var(--accent); background: var(--accent-subtle); }
.ss-group-name { font-weight: 600; color: var(--text-strong, var(--text)); }
.ss-main { min-width: 0; }
.ss-stack { display: flex; flex-direction: column; gap: 16px; }
.ss-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
.ss-title { font-size: 20px; font-weight: 700; margin: 0 0 6px; color: var(--text-strong, var(--text)); }
.ss-row { display: flex; align-items: center; gap: 8px; }
.ss-wrap { flex-wrap: wrap; }
.ss-top { margin-top: 12px; }
.ss-muted { color: var(--muted); }
.ss-small { font-size: 12.5px; }
.ss-stats { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
.ss-grid3 { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); }
.ss-field { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; color: var(--muted); }
.ss-span2 { grid-column: span 2; }
@media (max-width: 600px) { .ss-span2 { grid-column: auto; } }
.ss-add { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; }
.ss-textarea, .ss-select { width: 100%; font: inherit; font-size: 13px; padding: 8px 10px; border-radius: 8px;
  border: 1px solid var(--border); background: var(--bg); color: var(--text); }
.ss-select { width: auto; min-width: 160px; }
.ss-textarea:focus, .ss-select:focus { outline: none; border-color: var(--accent); }
.ss-people { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.ss-person { display: grid; grid-template-columns: 1fr auto auto; align-items: center; gap: 12px; padding: 8px 0;
  border-bottom: 1px solid var(--border); color: var(--text); }
.ss-person:last-child { border-bottom: none; }
.ss-person-name { font-weight: 500; }
.ss-link { background: none; border: none; padding: 0; font: inherit; font-size: 12.5px; color: var(--accent); cursor: pointer; }
.ss-link:hover { text-decoration: underline; }
.ss-danger { color: var(--danger); }
.ss-word { border: 2px dashed var(--accent); background: var(--accent-subtle); color: var(--text); border-radius: 12px; padding: 16px; }
.ss-word-text { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 24px; font-weight: 700; margin: 8px 0;
  color: var(--text-strong, var(--text)); letter-spacing: 0.02em; user-select: all; }
.ss-giftee { font-size: 32px; font-weight: 800; margin: 4px 0 12px; color: var(--accent); }
.ss-wish { background: var(--bg-elevated); color: var(--text); border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; }
.ss-pre { white-space: pre-wrap; margin: 4px 0 0; }
`, O = "/api/apps/secret-santa";
function b(r) {
  var i, c;
  const s = r;
  return ((i = s == null ? void 0 : s.body) == null ? void 0 : i.error) || ((c = s == null ? void 0 : s.data) == null ? void 0 : c.error) || (s == null ? void 0 : s.message) || "Something went wrong.";
}
async function x(r, s, i, c) {
  const o = `${O}${i}`;
  return s === "get" ? r.get(o) : s === "del" ? r.del(o) : r[s](o, c ?? {});
}
function se() {
  const r = j(), s = N(), [i, c] = f(null), [o, h] = f(null), [p, w] = f(null), m = G(async () => {
    try {
      const n = await x(r, "get", "/groups");
      c(n.groups), h((t) => {
        var y;
        return t ?? ((y = n.groups[0]) == null ? void 0 : y.id) ?? null;
      });
    } catch (n) {
      s(b(n), { type: "error" }), c([]);
    }
  }, [r, s]), u = G(async (n) => {
    try {
      const t = await x(r, "get", `/groups/${n}`);
      w(t.group);
    } catch (t) {
      s(b(t), { type: "error" }), w(null);
    }
  }, [r, s]);
  P(() => {
    m();
  }, [m]), P(() => {
    o ? u(o) : w(null);
  }, [o, u]);
  const g = G((n) => {
    w(n), m();
  }, [m]);
  return /* @__PURE__ */ a(R, { children: [
    /* @__PURE__ */ e("style", { children: L }),
    /* @__PURE__ */ e(
      M,
      {
        title: "Secret Santa",
        subtitle: "Draw names where nobody, the organizer included, sees who drew whom."
      }
    ),
    /* @__PURE__ */ a("div", { className: "ss-root", children: [
      /* @__PURE__ */ a("aside", { className: "ss-side", children: [
        /* @__PURE__ */ e(Y, { api: r, onCreated: (n) => {
          h(n.id), g(n);
        } }),
        /* @__PURE__ */ a("div", { className: "ss-list", children: [
          i === null && /* @__PURE__ */ e("p", { className: "ss-muted", children: "Loading…" }),
          (i == null ? void 0 : i.length) === 0 && /* @__PURE__ */ e("p", { className: "ss-muted", children: "No groups yet. Create one above." }),
          i == null ? void 0 : i.map((n) => /* @__PURE__ */ a(
            "button",
            {
              className: `ss-group-row ${o === n.id ? "is-active" : ""}`,
              onClick: () => h(n.id),
              children: [
                /* @__PURE__ */ e("span", { className: "ss-group-name", children: n.name }),
                /* @__PURE__ */ a("span", { className: "ss-muted ss-small", children: [
                  n.count,
                  " ",
                  n.count === 1 ? "person" : "people",
                  n.status === "drawn" ? ` · ${n.revealed}/${n.count} revealed` : " · open"
                ] })
              ]
            },
            n.id
          ))
        ] })
      ] }),
      /* @__PURE__ */ e("main", { className: "ss-main", children: p ? /* @__PURE__ */ e(
        U,
        {
          api: r,
          group: p,
          onChanged: g,
          onDeleted: () => {
            h(null), w(null), m();
          }
        },
        p.id
      ) : /* @__PURE__ */ e(
        I,
        {
          icon: /* @__PURE__ */ e("span", { style: { fontSize: 32 }, children: "🎁" }),
          title: "Start a gift exchange",
          subtitle: "Create a group, add people, then draw names. Each person gets a secret word that only they can use to see their match."
        }
      ) })
    ] })
  ] });
}
function Y({ api: r, onCreated: s }) {
  const i = N(), [c, o] = f(""), [h, p] = f(!1);
  return /* @__PURE__ */ a("form", { className: "ss-row", onSubmit: async (m) => {
    if (m.preventDefault(), !!c.trim()) {
      p(!0);
      try {
        const u = await x(r, "post", "/groups", { name: c });
        o(""), s(u.group);
      } catch (u) {
        i(b(u), { type: "error" });
      } finally {
        p(!1);
      }
    }
  }, children: [
    /* @__PURE__ */ e(S, { placeholder: "New group, e.g. Team 2026", value: c, onChange: (m) => o(m.target.value) }),
    /* @__PURE__ */ e(v, { primary: !0, busy: h, type: "submit", disabled: !c.trim(), children: "Create" })
  ] });
}
function U({ api: r, group: s, onChanged: i, onDeleted: c }) {
  const o = N(), [h, p] = f(null), [w, m] = f(""), u = s.status === "drawn", g = F(() => Object.fromEntries(s.participants.map((d) => [d.id, d.name])), [s]), n = s.participants.filter((d) => d.revealed).length, t = async (d, C) => {
    m(d);
    try {
      return await C();
    } catch (l) {
      o(b(l), { type: "error" });
      return;
    } finally {
      m("");
    }
  }, y = () => t("draw", async () => {
    const d = await x(r, "post", `/groups/${s.id}/draw`);
    i(d.group), o("Names drawn. Everyone can now reveal their match with their secret word.", { type: "success" });
  }), k = () => {
    window.confirm("Undo the draw? Everyone’s match is thrown away and you can draw again.") && t("undo", async () => i((await x(r, "post", `/groups/${s.id}/undo-draw`)).group));
  }, A = (d) => t("rm", async () => i((await x(r, "del", `/groups/${s.id}/people/${d.id}`)).group)), E = (d) => {
    const C = `Give ${d.name} a new secret word? Their old word stops working, and the group sees that a new word was issued.`;
    window.confirm(C) && t("word", async () => {
      const l = await x(r, "post", `/groups/${s.id}/people/${d.id}/new-word`);
      i(l.group), p({ name: d.name, word: l.secretWord });
    });
  }, T = () => {
    window.confirm(`Delete “${s.name}” and everything in it? This cannot be undone.`) && t("delete", async () => {
      await x(r, "del", `/groups/${s.id}`), c();
    });
  };
  return /* @__PURE__ */ a("div", { className: "ss-stack", children: [
    /* @__PURE__ */ a("div", { className: "ss-head", children: [
      /* @__PURE__ */ a("div", { children: [
        /* @__PURE__ */ e("h2", { className: "ss-title", children: s.name }),
        /* @__PURE__ */ a("div", { className: "ss-row ss-muted ss-small", children: [
          u ? /* @__PURE__ */ e(W, { variant: "ok", children: "Names drawn" }) : /* @__PURE__ */ e(W, { variant: "muted", children: "Open for sign-ups" }),
          s.budget && /* @__PURE__ */ a("span", { children: [
            "Budget ",
            s.budget
          ] }),
          s.date && /* @__PURE__ */ a("span", { children: [
            "Exchange on ",
            s.date
          ] })
        ] })
      ] }),
      /* @__PURE__ */ a("div", { className: "ss-row", children: [
        u ? /* @__PURE__ */ e(v, { busy: w === "undo", onClick: k, children: "Undo draw" }) : /* @__PURE__ */ e(v, { primary: !0, busy: w === "draw", onClick: y, disabled: s.participants.length < 3, children: "Draw names" }),
        /* @__PURE__ */ e(v, { danger: !0, busy: w === "delete", onClick: T, children: "Delete" })
      ] })
    ] }),
    /* @__PURE__ */ a("div", { className: "ss-stats", children: [
      /* @__PURE__ */ e(z, { label: "People", value: s.participants.length, accent: !0 }),
      /* @__PURE__ */ e(z, { label: "Exclusions", value: s.exclusions.length }),
      /* @__PURE__ */ e(z, { label: "Revealed", value: u ? `${n}/${s.participants.length}` : "–" })
    ] }),
    h && /* @__PURE__ */ e(J, { name: h.name, word: h.word, onDone: () => p(null) }),
    u && /* @__PURE__ */ e(K, { api: r, group: s }),
    /* @__PURE__ */ e(V, { api: r, group: s, onChanged: i }),
    /* @__PURE__ */ a(D, { children: [
      /* @__PURE__ */ e(B, { children: "People" }),
      !u && !h && /* @__PURE__ */ e(q, { api: r, group: s, onAdded: (d, C, l) => {
        i(d), p({ name: C, word: l });
      } }),
      s.participants.length === 0 && /* @__PURE__ */ e("p", { className: "ss-muted", children: "Nobody yet. Add each person here, or hand the screen to them so they can join and see their word privately." }),
      /* @__PURE__ */ e("ul", { className: "ss-people", children: s.participants.map((d) => /* @__PURE__ */ a("li", { className: "ss-person", children: [
        /* @__PURE__ */ e("span", { className: "ss-person-name", children: d.name }),
        /* @__PURE__ */ a("span", { className: "ss-row ss-small", children: [
          d.hasWishlist && /* @__PURE__ */ e(W, { variant: "aim", children: "wishlist" }),
          d.revealed && /* @__PURE__ */ e(W, { variant: "ok", children: "revealed" }),
          d.reissued > 0 && /* @__PURE__ */ e("span", { title: "A new secret word was issued for this person. Shown so a peek is never silent.", children: /* @__PURE__ */ a(W, { variant: "warn", children: [
            "new word ×",
            d.reissued
          ] }) })
        ] }),
        /* @__PURE__ */ a("span", { className: "ss-row", children: [
          /* @__PURE__ */ e("button", { className: "ss-link", onClick: () => E(d), children: "New word" }),
          !u && /* @__PURE__ */ e("button", { className: "ss-link ss-danger", onClick: () => A(d), children: "Remove" })
        ] })
      ] }, d.id)) }),
      !u && s.participants.length > 0 && s.participants.length < 3 && /* @__PURE__ */ e("p", { className: "ss-muted ss-small", children: "Add at least 3 people to draw names." })
    ] }),
    /* @__PURE__ */ e(Q, { api: r, group: s, names: g, onChanged: i })
  ] });
}
function V({ api: r, group: s, onChanged: i }) {
  const c = N(), [o, h] = f(s.budget), [p, w] = f(s.date), [m, u] = f(s.notes), g = o !== s.budget || p !== s.date || m !== s.notes;
  return /* @__PURE__ */ a(D, { children: [
    /* @__PURE__ */ e(B, { children: "Exchange details" }),
    /* @__PURE__ */ a("div", { className: "ss-grid3", children: [
      /* @__PURE__ */ a("label", { className: "ss-field", children: [
        "Budget",
        /* @__PURE__ */ e(S, { value: o, placeholder: "$25", onChange: (t) => h(t.target.value) })
      ] }),
      /* @__PURE__ */ a("label", { className: "ss-field", children: [
        "Exchange date",
        /* @__PURE__ */ e(S, { type: "date", value: p, onChange: (t) => w(t.target.value) })
      ] }),
      /* @__PURE__ */ a("label", { className: "ss-field ss-span2", children: [
        "Notes for everyone",
        /* @__PURE__ */ e(S, { value: m, placeholder: "Gifts under the tree by Friday noon", onChange: (t) => u(t.target.value) })
      ] })
    ] }),
    g && /* @__PURE__ */ e("div", { className: "ss-row ss-top", children: /* @__PURE__ */ e(v, { primary: !0, onClick: async () => {
      try {
        i((await x(r, "patch", `/groups/${s.id}`, { budget: o, date: p, notes: m })).group), c("Saved.", { type: "success" });
      } catch (t) {
        c(b(t), { type: "error" });
      }
    }, children: "Save details" }) })
  ] });
}
function q({ api: r, group: s, onAdded: i }) {
  const c = N(), [o, h] = f(""), [p, w] = f(""), [m, u] = f(!1);
  return /* @__PURE__ */ a("form", { className: "ss-add", onSubmit: async (n) => {
    n.preventDefault(), u(!0);
    try {
      const t = await x(r, "post", `/groups/${s.id}/people`, { name: o, wishlist: p });
      i(t.group, o.trim(), t.secretWord), h(""), w("");
    } catch (t) {
      c(b(t), { type: "error" });
    } finally {
      u(!1);
    }
  }, children: [
    /* @__PURE__ */ e(S, { placeholder: "Name", value: o, onChange: (n) => h(n.target.value) }),
    /* @__PURE__ */ e(
      "textarea",
      {
        className: "ss-textarea",
        rows: 2,
        placeholder: "Wishlist (optional): sizes, hobbies, links, things to avoid",
        value: p,
        onChange: (n) => w(n.target.value)
      }
    ),
    /* @__PURE__ */ e("div", { className: "ss-row", children: /* @__PURE__ */ e(v, { primary: !0, busy: m, type: "submit", disabled: !o.trim(), children: "Add and show secret word" }) })
  ] });
}
function J({ name: r, word: s, onDone: i }) {
  const c = N();
  return /* @__PURE__ */ a("div", { className: "ss-word", role: "alert", children: [
    /* @__PURE__ */ a("div", { className: "ss-small ss-muted", children: [
      "Only ",
      r,
      " should see this. It is shown once."
    ] }),
    /* @__PURE__ */ e("div", { className: "ss-word-text", children: s }),
    /* @__PURE__ */ a("div", { className: "ss-small", children: [
      r,
      " uses this word to see who they drew and to edit their wishlist. Send it to them privately, for example in a direct message."
    ] }),
    /* @__PURE__ */ a("div", { className: "ss-row ss-top", children: [
      /* @__PURE__ */ e(v, { onClick: async () => {
        try {
          await navigator.clipboard.writeText(s), c("Copied.", { type: "success" });
        } catch {
          c("Copy failed. Write the word down instead.", { type: "error" });
        }
      }, children: "Copy" }),
      /* @__PURE__ */ e(v, { primary: !0, onClick: i, children: "Done, hide it" })
    ] })
  ] });
}
function K({ api: r, group: s }) {
  const i = N(), { openChat: c } = H(), [o, h] = f(""), [p, w] = f(""), [m, u] = f(!1), [g, n] = f(null), [t, y] = f(!1), [k, A] = f(""), E = () => {
    n(null), w(""), h(""), y(!1);
  }, T = async (l) => {
    l.preventDefault(), u(!0);
    try {
      const $ = await x(r, "post", `/groups/${s.id}/reveal`, { participantId: o, secretWord: p });
      n($), A($.you.wishlist);
    } catch ($) {
      i(b($), { type: "error" });
    } finally {
      u(!1);
    }
  }, d = async () => {
    try {
      await x(r, "post", `/groups/${s.id}/wishlist`, { participantId: o, secretWord: p, wishlist: k }), n((l) => l && { ...l, you: { ...l.you, wishlist: k } }), y(!1), i("Wishlist saved.", { type: "success" });
    } catch (l) {
      i(b(l), { type: "error" });
    }
  }, C = () => {
    if (!g) return;
    const l = g.group, $ = [
      `Help me pick a Secret Santa gift for ${g.giftee.name}.`,
      l.budget ? `Budget: ${l.budget}.` : "",
      l.date ? `The exchange is on ${l.date}.` : "",
      g.giftee.wishlist ? `Their wishlist:
${g.giftee.wishlist}` : "They did not write a wishlist.",
      "Give me five ideas that fit, with a rough price for each."
    ].filter(Boolean);
    c({ agent: "secret-santa-elf", message: $.join(`
`), autoSend: !1, memoryMode: "temporary" });
  };
  return g ? /* @__PURE__ */ a(D, { children: [
    /* @__PURE__ */ a(B, { children: [
      "Hi ",
      g.you.name,
      ", you are Secret Santa for…"
    ] }),
    /* @__PURE__ */ e("div", { className: "ss-giftee", children: g.giftee.name }),
    /* @__PURE__ */ a("div", { className: "ss-wish", children: [
      /* @__PURE__ */ e("div", { className: "ss-small ss-muted", children: "Their wishlist" }),
      /* @__PURE__ */ e("p", { className: "ss-pre", children: g.giftee.wishlist || "No wishlist yet. Check back later, they can add one anytime." })
    ] }),
    t ? /* @__PURE__ */ a("div", { className: "ss-stack ss-top", children: [
      /* @__PURE__ */ e("div", { className: "ss-small ss-muted", children: "Your own wishlist (your Santa sees this)" }),
      /* @__PURE__ */ e("textarea", { className: "ss-textarea", rows: 4, value: k, onChange: (l) => A(l.target.value) }),
      /* @__PURE__ */ a("div", { className: "ss-row", children: [
        /* @__PURE__ */ e(v, { primary: !0, onClick: d, children: "Save my wishlist" }),
        /* @__PURE__ */ e(v, { onClick: () => y(!1), children: "Cancel" })
      ] })
    ] }) : null,
    /* @__PURE__ */ a("div", { className: "ss-row ss-top", children: [
      /* @__PURE__ */ e(v, { onClick: C, children: "Ask the elf for gift ideas" }),
      !t && /* @__PURE__ */ e(v, { onClick: () => y(!0), children: "Edit my wishlist" }),
      /* @__PURE__ */ e(v, { primary: !0, onClick: E, children: "Hide before passing the screen on" })
    ] })
  ] }) : /* @__PURE__ */ a(D, { children: [
    /* @__PURE__ */ e(B, { children: "See who you drew" }),
    /* @__PURE__ */ e("p", { className: "ss-muted ss-small", children: "Pick your name and type your secret word. Hide the result when you are done." }),
    /* @__PURE__ */ a("form", { className: "ss-row ss-wrap", onSubmit: T, children: [
      /* @__PURE__ */ a("select", { className: "ss-select", value: o, onChange: (l) => h(l.target.value), children: [
        /* @__PURE__ */ e("option", { value: "", children: "Your name…" }),
        s.participants.map((l) => /* @__PURE__ */ e("option", { value: l.id, children: l.name }, l.id))
      ] }),
      /* @__PURE__ */ e(S, { type: "password", autoComplete: "off", placeholder: "secret word", value: p, onChange: (l) => w(l.target.value) }),
      /* @__PURE__ */ e(v, { primary: !0, busy: m, type: "submit", disabled: !o || !p.trim(), children: "Reveal" })
    ] })
  ] });
}
function Q({ api: r, group: s, names: i, onChanged: c }) {
  const o = N(), [h, p] = f(""), [w, m] = f(""), u = s.status === "drawn";
  if (s.participants.length < 2 && s.exclusions.length === 0) return null;
  const g = async () => {
    try {
      c((await x(r, "post", `/groups/${s.id}/exclusions`, { a: h, b: w })).group), p(""), m("");
    } catch (t) {
      o(b(t), { type: "error" });
    }
  }, n = async (t, y) => {
    try {
      c((await x(r, "del", `/groups/${s.id}/exclusions/${t}/${y}`)).group);
    } catch (k) {
      o(b(k), { type: "error" });
    }
  };
  return /* @__PURE__ */ a(D, { children: [
    /* @__PURE__ */ e(B, { children: "Exclusions" }),
    /* @__PURE__ */ e("p", { className: "ss-muted ss-small", children: "People who should not draw each other, such as partners or housemates. Works both ways." }),
    /* @__PURE__ */ e("ul", { className: "ss-people", children: s.exclusions.map(([t, y]) => /* @__PURE__ */ a("li", { className: "ss-person", children: [
      /* @__PURE__ */ a("span", { children: [
        i[t],
        " ↔ ",
        i[y]
      ] }),
      !u && /* @__PURE__ */ e("button", { className: "ss-link ss-danger", onClick: () => n(t, y), children: "Remove" })
    ] }, `${t}-${y}`)) }),
    !u && /* @__PURE__ */ a("div", { className: "ss-row ss-wrap ss-top", children: [
      /* @__PURE__ */ a("select", { className: "ss-select", value: h, onChange: (t) => p(t.target.value), children: [
        /* @__PURE__ */ e("option", { value: "", children: "Person…" }),
        s.participants.map((t) => /* @__PURE__ */ e("option", { value: t.id, children: t.name }, t.id))
      ] }),
      /* @__PURE__ */ e("span", { className: "ss-muted", children: "should not draw" }),
      /* @__PURE__ */ a("select", { className: "ss-select", value: w, onChange: (t) => m(t.target.value), children: [
        /* @__PURE__ */ e("option", { value: "", children: "Person…" }),
        s.participants.filter((t) => t.id !== h).map((t) => /* @__PURE__ */ e("option", { value: t.id, children: t.name }, t.id))
      ] }),
      /* @__PURE__ */ e(v, { onClick: g, disabled: !h || !w, children: "Add exclusion" })
    ] })
  ] });
}
export {
  se as default
};
