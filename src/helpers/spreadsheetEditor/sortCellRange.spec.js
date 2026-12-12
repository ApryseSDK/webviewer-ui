import sortCellRange from './sortCellRange';
import core from 'core';

jest.mock('core');

const createDocumentViewer = (sheet, activeSheetIndex = 2, range = { firstRow: 1, lastRow: 5, firstColumn: 0, lastColumn: 0 }) => {
  const getSheetAt = jest.fn(() => sheet);
  const manager = {
    getWorkbook: jest.fn(() => ({ activeSheetIndex, getSheetAt })),
    getSelectedCellRange: jest.fn(() => range),
  };
  return { documentViewer: { getSpreadsheetEditorManager: () => manager }, manager, getSheetAt, range };
};

describe('sortCellRange', () => {
  let sheet;

  beforeEach(() => {
    sheet = { sortCellRange: jest.fn() };
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    core.getDocumentViewer.mockReset();
  });

  it('should sort the selected range ascending', () => {
    const { documentViewer, range } = createDocumentViewer(sheet);
    expect(sortCellRange('sortAscending', documentViewer)).toBe(true);
    expect(sheet.sortCellRange).toHaveBeenCalledWith(range, { order: 'Ascending' });
  });

  it('should sort the selected range descending', () => {
    const { documentViewer, range } = createDocumentViewer(sheet);
    expect(sortCellRange('sortDescending', documentViewer)).toBe(true);
    expect(sheet.sortCellRange).toHaveBeenCalledWith(range, { order: 'Descending' });
  });

  it('should sort the active sheet', () => {
    const { documentViewer, getSheetAt } = createDocumentViewer(sheet, 2);
    sortCellRange('sortAscending', documentViewer);
    expect(getSheetAt).toHaveBeenCalledWith(2);
  });

  it('should only use the document viewer it is given and not the current instance', () => {
    const otherSheet = { sortCellRange: jest.fn() };
    const other = createDocumentViewer(otherSheet);
    core.getDocumentViewer.mockReturnValue(other.documentViewer);
    const { documentViewer } = createDocumentViewer(sheet);

    sortCellRange('sortAscending', documentViewer);

    expect(sheet.sortCellRange).toHaveBeenCalledTimes(1);
    expect(otherSheet.sortCellRange).not.toHaveBeenCalled();
    expect(core.getDocumentViewer).not.toHaveBeenCalled();
  });

  it('should do nothing for an unknown sort type', () => {
    const { documentViewer } = createDocumentViewer(sheet);
    expect(sortCellRange('bogus', documentViewer)).toBe(false);
    expect(sortCellRange(undefined, documentViewer)).toBe(false);
    expect(sheet.sortCellRange).not.toHaveBeenCalled();
  });

  it('should do nothing when there is no document viewer', () => {
    expect(sortCellRange('sortAscending', undefined)).toBe(false);
    expect(sheet.sortCellRange).not.toHaveBeenCalled();
  });

  it('should do nothing when there is no workbook or selection', () => {
    const noWorkbook = createDocumentViewer(sheet);
    noWorkbook.manager.getWorkbook = jest.fn(() => undefined);
    expect(sortCellRange('sortAscending', noWorkbook.documentViewer)).toBe(false);

    const noSelection = createDocumentViewer(sheet);
    noSelection.manager.getSelectedCellRange = jest.fn(() => undefined);
    expect(sortCellRange('sortAscending', noSelection.documentViewer)).toBe(false);
    expect(sheet.sortCellRange).not.toHaveBeenCalled();
  });

  it('should return false and log the error when the core sort throws', () => {
    sheet.sortCellRange.mockImplementation(() => {
      throw new Error('merged');
    });
    const { documentViewer } = createDocumentViewer(sheet);
    expect(sortCellRange('sortAscending', documentViewer)).toBe(false);
    expect(console.error).toHaveBeenCalled();
  });
});
