// Phase 05: label table cells from their header row so CSS can render tables as
// stacked cards on phones. Explicit ARIA roles keep table semantics when the
// mobile CSS switches the elements to display:block.
const SKIP = "#academy-report-card, [data-no-cards]";

export function labelTable(table) {
  if (table.closest(SKIP)) return false;
  const headingCells = [...table.querySelectorAll("thead th")];
  const headers = headingCells.map(th => th.textContent.trim());
  if (!headers.length) return false;
  const scrollContainer = table.closest(".table-scroll");
  if (scrollContainer && !scrollContainer.hasAttribute("tabindex")) {
    scrollContainer.setAttribute("tabindex", "0");
  }
  if (scrollContainer && !scrollContainer.hasAttribute("aria-label")) {
    const caption = table.querySelector?.("caption")?.textContent?.trim();
    const heading = table.closest("section,.panel")?.querySelector?.("h1,h2,h3")?.textContent?.trim();
    scrollContainer.setAttribute("role", "region");
    scrollContainer.setAttribute("aria-label", `${caption || heading || "Records"} table`);
  }
  const rows = [...table.querySelectorAll("tr")];
  // Flattening spanning/multi-row headers into cards changes their meaning.
  // Keep those tables as keyboard-accessible scrollable tables instead.
  if (new Set(headingCells.map(cell => cell.parentElement)).size > 1 ||
      rows.some(row => [...row.children].some(cell => Number(cell.getAttribute("colspan") || 1) > 1 || Number(cell.getAttribute("rowspan") || 1) > 1))) {
    table.removeAttribute("data-cards");
    scrollContainer?.setAttribute("data-scroll-only", "");
    return false;
  }
  scrollContainer?.removeAttribute("data-scroll-only");
  table.setAttribute("data-cards", "");
  table.setAttribute("role", "table");
  table.querySelectorAll("thead th").forEach(th => th.setAttribute("role", "columnheader"));
  rows.forEach(tr => {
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
  let queued = false, disposed = false, frame;
  const dirty = new Set();
  const run = () => {
    queued = false;
    if (!disposed) for (const table of dirty) if (root.contains(table)) labelTable(table);
    dirty.clear();
  };
  root.querySelectorAll("table").forEach(labelTable);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      const element = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      const table = element?.closest("table");
      if (table) dirty.add(table);
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches("table")) dirty.add(node);
        node.querySelectorAll("table").forEach(t => dirty.add(t));
      }
    }
    if (dirty.size && !queued) { queued = true; frame = requestAnimationFrame(run); }
  });
  observer.observe(root, { childList: true, characterData: true, subtree: true });
  return () => { disposed=true; dirty.clear(); observer.disconnect(); if(frame!==undefined)cancelAnimationFrame(frame); };
}
