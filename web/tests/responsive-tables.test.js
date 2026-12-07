import { test } from "node:test";
import assert from "node:assert/strict";
import { labelTable } from "../src/responsive-tables.js";

function el(tag, children = [], text = "", parent = null) {
  const node = { tagName: tag.toUpperCase(), attrs: {}, children, parentElement: parent, textContent: text,
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k] ?? null; },
    hasAttribute(k) { return k in this.attrs; }, closest() { return this._skip ? {} : null; } };
  node.removeAttribute = k => { delete node.attrs[k]; };
  children.forEach(c => (c.parentElement = node));
  return node;
}
function table(skip = false) {
  const head = el("tr", [el("th", [], "Name"), el("th", [], "Status")]);
  const thead = el("thead", [head]);
  const row = el("tr", [el("td", [], "A"), el("td", [], "Active"), el("td", [], "x")]);
  const tbody = el("tbody", [row]);
  const t = el("table", [thead, tbody]);
  t._skip = skip;
  const all = sel => sel === "thead th" ? head.children : sel === "tr" ? [head, row] : [];
  t.querySelectorAll = all;
  return { t, row, head };
}

test("cells receive header labels and roles", () => {
  const { t, row, head } = table();
  assert.equal(labelTable(t), true);
  assert.equal(t.getAttribute("role"), "table");
  assert.equal(head.getAttribute("role"), "row");
  assert.deepEqual(row.children.map(c => c.getAttribute("data-label")), ["Name", "Status", ""]);
  assert.equal(row.children[0].getAttribute("role"), "cell");
});

test("report card tables are excluded", () => {
  const { t } = table(true);
  assert.equal(labelTable(t), false);
  assert.equal(t.hasAttribute("data-cards"), false);
});

test("merged headers retain table semantics instead of misleading card labels", () => {
  const {t,head}=table();
  assert.equal(labelTable(t),true);
  head.children[0].setAttribute("colspan","2");
  assert.equal(labelTable(t),false);
  assert.equal(t.hasAttribute("data-cards"),false);
});

test("updated headers replace existing card labels", () => {
  const {t,row,head}=table();
  labelTable(t);
  head.children[0].textContent="Updated name";
  labelTable(t);
  assert.equal(row.children[0].getAttribute("data-label"),"Updated name");
});
