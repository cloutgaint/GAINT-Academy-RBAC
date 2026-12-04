// Phase 05: label table cells from their header row so CSS can render tables as
// stacked cards on phones. Explicit ARIA roles keep table semantics when the
// mobile CSS switches the elements to display:block.
const SKIP = "#academy-report-card, [data-no-cards]";

export function labelTable(table) {
  if (table.closest(SKIP)) return false;
  const headers = [...table.querySelectorAll("thead th")].map(th => th.textContent.trim());
  if (!headers.length) return false;
  const scrollContainer = table.closest(".table-scroll");
  if (scrollContainer && !scrollContainer.hasAttribute("tabindex")) {
    scrollContainer.setAttribute("tabindex", "0");
  }
  table.setAttribute("data-cards", "");
  table.setAttribute("role", "table");
  table.querySelectorAll("thead th").forEach(th => th.setAttribute("role", "columnheader"));
  table.querySelectorAll("tr").forEach(tr => {
    tr.setAttribute("role", "row");
    if (tr.parentElement?.tagName === "THEAD") return;
    [...tr.children].forEach((cell, i) => {
      const label = headers[i] ?? "";
      if (cell.getAttribute("data-label") !== label) cell.setAttribute("data-label", label);
      if (!cell.hasAttribute("role")) cell.setAttribute("role", cell.tagName === "TH" ? "rowheader" : "cell");
    });
  });
  return true;
}

export function observeTables(root) {
  if (!root || typeof MutationObserver === "undefined") return () => {};
  let queued = false;
  const run = () => { queued = false; root.querySelectorAll("table").forEach(labelTable); };
  run();
  const observer = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } });
  observer.observe(root, { childList: true, subtree: true });
  return () => observer.disconnect();
}
