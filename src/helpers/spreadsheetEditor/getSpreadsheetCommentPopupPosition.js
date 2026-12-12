import { SPREADSHEET_SHEET_INDEX_KEY, SPREADSHEET_ROW_KEY, SPREADSHEET_COLUMN_KEY } from 'constants/spreadsheetEditor';
import { getSpreadsheetEditorRoot } from 'helpers/getRootNode';
import { defaultGap, getSafeScale } from 'helpers/getPopupPosition';
import getSpreadsheetCustomDataInt from './getSpreadsheetCustomDataInt';

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

/**
 * Gets the position of the comment popup so that it sits next to the commented cell, inside the visible grid.
 * It defaults to the right of the cell, flips to the left when there is no room, and moves up near the bottom.
 * A merged cell is treated as the whole merged range.
 * The result is relative to the popup's offset parent, ready to be used as `left`/`top`, with the height of
 * the grid as `maxHeight`.
 * Returns null when the cell is on another sheet, hidden or scrolled out of view.
 * @ignore
 * @param {object} core
 * @param {Core.Annotations.Annotation} annotation The spreadsheet comment annotation.
 * @param {HTMLElement} popupElement
 * @param {string} [instanceId] The WebViewer instance the popup belongs to, so another instance's grid is never measured.
 * @returns {{left: number, top: number, maxHeight: number}|null}
 */
const getSpreadsheetCommentPopupPosition = (core, annotation, popupElement, instanceId) => {
  const manager = core.getDocumentViewer()?.getSpreadsheetEditorManager();
  const grid = getSpreadsheetEditorRoot(instanceId)?.querySelector('.leadsheet-grid-window');
  const workbook = manager?.getWorkbook();
  if (!workbook || !grid || !popupElement) {
    return null;
  }
  if (getSpreadsheetCustomDataInt(annotation, SPREADSHEET_SHEET_INDEX_KEY) !== workbook.activeSheetIndex) {
    return null;
  }

  // In viewport coordinates, already scrolled and zoomed.
  const rect = manager.getCanvasPositionFromCell({
    row: getSpreadsheetCustomDataInt(annotation, SPREADSHEET_ROW_KEY),
    column: getSpreadsheetCustomDataInt(annotation, SPREADSHEET_COLUMN_KEY),
  });
  if (!rect) {
    return null;
  }

  const bounds = grid.getBoundingClientRect();
  const cell = { left: rect.x1, top: rect.y1, right: rect.x2, bottom: rect.y2 };
  const isVisible = cell.right > cell.left && cell.bottom > cell.top
    && cell.right > bounds.left && cell.left < bounds.right
    && cell.bottom > bounds.top && cell.top < bounds.bottom;
  if (!isVisible) {
    return null;
  }

  // The bounds are measured on screen, but left/top are applied in CSS pixels, which differ when the
  // Web Component host is scaled.
  const { scaleX, scaleY } = getSafeScale(instanceId);
  const { width, height } = popupElement.getBoundingClientRect();
  let left = cell.right + defaultGap;
  if (left + width > bounds.right) {
    left = cell.left - defaultGap - width;
  }
  let top = cell.top;
  if (top + height > bounds.bottom) {
    top = cell.bottom - height;
  }
  left = clamp(left, bounds.left, Math.max(bounds.left, bounds.right - width));
  top = clamp(top, bounds.top, Math.max(bounds.top, bounds.bottom - height));

  const parent = popupElement.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 };
  return {
    left: Math.round((left - parent.left) / scaleX),
    top: Math.round((top - parent.top) / scaleY),
    // Limited to the grid, not to the space below the popup, so a growing popup keeps its full height and moves up,
    // and only scrolls once it fills the grid.
    maxHeight: Math.floor((bounds.bottom - bounds.top) / scaleY),
  };
};

export default getSpreadsheetCommentPopupPosition;
