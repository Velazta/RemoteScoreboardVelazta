import { generateUUID } from "./scoreboardHelpers";

export interface BoardRow {
  id: string;
  title?: string;
  items: string[];
}

export interface PersistedBoardLayout {
  version: 1;
  rows: BoardRow[];
  panelTitles: Record<string, string>;
}

const BOARD_STORAGE_PREFIX = "velazta_panel_layout_v1_";

function normalizeRow(row: BoardRow): BoardRow {
  if (row.items.length <= 1) {
    return { id: row.id, items: [...row.items] };
  }
  return {
    id: row.id,
    ...(row.title ? { title: row.title } : {}),
    items: [...row.items],
  };
}

export function reconcileBoardRows(
  savedRows: BoardRow[],
  activePanelIds: string[]
): BoardRow[] {
  const activeSet = new Set(activePanelIds);
  const seen = new Set<string>();
  const result: BoardRow[] = [];

  for (const row of savedRows) {
    const kept: string[] = [];
    for (const itemId of row.items) {
      if (activeSet.has(itemId) && !seen.has(itemId)) {
        seen.add(itemId);
        kept.push(itemId);
      }
    }
    if (kept.length > 0) {
      result.push(normalizeRow({ ...row, items: kept }));
    }
  }

  for (const itemId of activePanelIds) {
    if (!seen.has(itemId)) {
      seen.add(itemId);
      result.push({ id: `row-${itemId}`, items: [itemId] });
    }
  }

  return result;
}

function removePanelFromRows(rows: BoardRow[], panelId: string): BoardRow[] {
  const next: BoardRow[] = [];
  for (const row of rows) {
    const filtered = row.items.filter((id) => id !== panelId);
    if (filtered.length > 0) {
      next.push(normalizeRow({ ...row, items: filtered }));
    }
  }
  return next;
}

export function groupPanelIntoRow(
  rows: BoardRow[],
  draggedPanelId: string,
  targetRowId: string
): BoardRow[] {
  const sourceRow = rows.find((r) => r.items.includes(draggedPanelId));
  if (!sourceRow || sourceRow.id === targetRowId) {
    return rows;
  }

  const targetExists = rows.some((r) => r.id === targetRowId);
  if (!targetExists) {
    return rows;
  }

  const stripped = removePanelFromRows(rows, draggedPanelId);
  return stripped.map((row) => {
    if (row.id !== targetRowId) return row;
    return {
      ...row,
      items: [...row.items, draggedPanelId],
    };
  });
}

export function reorderPanelToRow(
  rows: BoardRow[],
  draggedPanelId: string,
  targetRowId: string,
  position: "before" | "after"
): BoardRow[] {
  const sourceRow = rows.find((r) => r.items.includes(draggedPanelId));
  if (!sourceRow) return rows;

  // If moving a single-item row directly before/after itself, no-op
  if (sourceRow.id === targetRowId && sourceRow.items.length === 1) {
    return rows;
  }

  const stripped = removePanelFromRows(rows, draggedPanelId);
  const targetIndex = stripped.findIndex((r) => r.id === targetRowId);
  const newRow: BoardRow = {
    id: `row-${draggedPanelId}-${generateUUID().slice(0, 6)}`,
    items: [draggedPanelId],
  };

  if (targetIndex === -1) {
    return [...stripped, newRow];
  }

  const insertAt = position === "before" ? targetIndex : targetIndex + 1;
  const next = [...stripped];
  next.splice(insertAt, 0, newRow);
  return next;
}

export function ungroupPanel(rows: BoardRow[], panelId: string): BoardRow[] {
  const rowIndex = rows.findIndex((r) => r.items.includes(panelId));
  if (rowIndex === -1) return rows;
  const row = rows[rowIndex];
  if (row.items.length <= 1) return rows;

  const remaining = row.items.filter((id) => id !== panelId);
  const next = [...rows];
  next[rowIndex] = normalizeRow({ ...row, items: remaining });
  next.splice(rowIndex + 1, 0, {
    id: `row-${panelId}-${generateUUID().slice(0, 6)}`,
    items: [panelId],
  });
  return next;
}

export function moveRowByDelta(
  rows: BoardRow[],
  rowId: string,
  delta: -1 | 1
): BoardRow[] {
  const index = rows.findIndex((r) => r.id === rowId);
  if (index === -1) return rows;
  const nextIndex = index + delta;
  if (nextIndex < 0 || nextIndex >= rows.length) return rows;
  const next = [...rows];
  const [moved] = next.splice(index, 1);
  next.splice(nextIndex, 0, moved);
  return next;
}

export function renameGroupRow(
  rows: BoardRow[],
  rowId: string,
  title: string
): BoardRow[] {
  const trimmed = title.trim();
  return rows.map((row) => {
    if (row.id !== rowId) return row;
    return {
      ...row,
      title: trimmed || undefined,
    };
  });
}

/**
 * Merges a filtered view's mutated rows back into the full board layout without
 * losing rows or grouped panels that belong to currently hidden scenes.
 */
export function mergeFilteredBoardRows(
  fullRows: BoardRow[],
  nextVisibleRows: BoardRow[],
  visiblePanelIds: string[]
): BoardRow[] {
  const visibleSet = new Set(visiblePanelIds);
  const preservedHiddenRows: BoardRow[] = [];

  for (const row of fullRows) {
    const hiddenItems = row.items.filter((id) => !visibleSet.has(id));
    if (hiddenItems.length > 0) {
      preservedHiddenRows.push({
        id: row.id,
        title: hiddenItems.length > 1 ? row.title : undefined,
        items: hiddenItems,
      });
    }
  }

  return [...preservedHiddenRows, ...nextVisibleRows];
}

export function loadPersistedBoardLayout(matchId: string | null): PersistedBoardLayout {
  if (typeof window === "undefined" || !matchId) {
    return { version: 1, rows: [], panelTitles: {} };
  }
  try {
    const raw = localStorage.getItem(`${BOARD_STORAGE_PREFIX}${matchId}`);
    if (!raw) return { version: 1, rows: [], panelTitles: {} };
    const parsed = JSON.parse(raw) as Partial<PersistedBoardLayout>;
    if (parsed && parsed.version === 1 && Array.isArray(parsed.rows)) {
      return {
        version: 1,
        rows: parsed.rows,
        panelTitles: parsed.panelTitles && typeof parsed.panelTitles === "object" ? parsed.panelTitles : {},
      };
    }
  } catch {
    // ignore corrupt localStorage
  }
  return { version: 1, rows: [], panelTitles: {} };
}

export function savePersistedBoardLayout(
  matchId: string | null,
  layout: PersistedBoardLayout
): void {
  if (typeof window === "undefined" || !matchId) return;
  try {
    localStorage.setItem(`${BOARD_STORAGE_PREFIX}${matchId}`, JSON.stringify(layout));
  } catch {
    // ignore storage quota errors
  }
}
