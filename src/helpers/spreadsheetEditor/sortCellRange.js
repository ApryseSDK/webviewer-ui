import { CELL_SORT_BUTTONS } from 'constants/customizationVariables';

const sortOrderMap = {
  [CELL_SORT_BUTTONS.ASCENDING]: 'Ascending',
  [CELL_SORT_BUTTONS.DESCENDING]: 'Descending',
};

/**
 * Sorts the currently selected cell range of the active sheet.
 * The document viewer is passed in, instead of being resolved from the shared `core` module, so that the sort always
 * runs against the instance that owns the button, even when another `<apryse-webviewer>` is the current instance.
 * @ignore
 * @param {string} sortType One of the CELL_SORT_BUTTONS values (sortAscending / sortDescending).
 * @param {Core.DocumentViewer} documentViewer The document viewer of the instance the sort was triggered from.
 * @returns {boolean} true if the range was sorted, false otherwise (invalid input, no selection or sort failure).
 */
const sortCellRange = (sortType, documentViewer) => {
  const order = sortOrderMap[sortType];
  if (!order) {
    return false;
  }

  const spreadsheetEditorManager = documentViewer?.getSpreadsheetEditorManager();
  const workbook = spreadsheetEditorManager?.getWorkbook();
  const activeSheet = workbook?.getSheetAt(workbook.activeSheetIndex);
  const selectedCellRange = spreadsheetEditorManager?.getSelectedCellRange();
  if (!activeSheet || !selectedCellRange) {
    return false;
  }

  try {
    activeSheet.sortCellRange(selectedCellRange, { order });
    return true;
  } catch (e) {
    // Includes ranges that contain merged cells, which can't be sorted.
    console.error(e);
    return false;
  }
};

export default sortCellRange;
