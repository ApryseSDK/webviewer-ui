import getSpreadsheetCommentPopupPosition from './getSpreadsheetCommentPopupPosition';
import { getSpreadsheetEditorRoot } from 'helpers/getRootNode';
import { defaultGap } from 'helpers/getPopupPosition';
import { getWebComponentScale } from 'helpers/getWebComponentScale';
import { SPREADSHEET_SHEET_INDEX_KEY, SPREADSHEET_ROW_KEY, SPREADSHEET_COLUMN_KEY } from 'constants/spreadsheetEditor';

jest.mock('core');
jest.mock('helpers/getRootNode', () => ({ getSpreadsheetEditorRoot: jest.fn() }));
jest.mock('helpers/getWebComponentScale', () => ({
  getWebComponentScale: jest.fn(() => ({ scaleX: 1, scaleY: 1 })),
}));

describe('getSpreadsheetCommentPopupPosition', () => {
  const gridRect = { left: 50, top: 100, right: 850, bottom: 600 };
  const parentRect = { left: 10, top: 20 };
  const popupSize = { width: 260, height: 200 };
  // A 100x20 px cell on screen, with its top-left corner at the given position.
  const cellAt = (x, y, width = 100, height = 20) => ({ x1: x, y1: y, x2: x + width, y2: y + height });

  let cellRect;
  let manager;
  let data;
  let popupElement;

  beforeEach(() => {
    cellRect = cellAt(150, 120);
    manager = { getWorkbook: () => ({ activeSheetIndex: 1 }), getCanvasPositionFromCell: jest.fn(() => cellRect) };
    data = { [SPREADSHEET_SHEET_INDEX_KEY]: '1', [SPREADSHEET_ROW_KEY]: '4', [SPREADSHEET_COLUMN_KEY]: '2' };
    popupElement = {
      getBoundingClientRect: () => popupSize,
      offsetParent: { getBoundingClientRect: () => parentRect },
    };
    getSpreadsheetEditorRoot.mockReturnValue({
      querySelector: (selector) => (selector === '.leadsheet-grid-window' ? { getBoundingClientRect: () => gridRect } : null),
    });
    getWebComponentScale.mockReturnValue({ scaleX: 1, scaleY: 1 });
  });

  const run = (instanceId) => getSpreadsheetCommentPopupPosition(
    { getDocumentViewer: () => ({ getSpreadsheetEditorManager: () => manager }) },
    { getCustomData: (key) => data[key] },
    popupElement,
    instanceId,
  );

  // The expected on-screen position of the popup, relative to its offset parent.
  const expectPopupAt = (left, top) => expect(run()).toMatchObject({ left: left - parentRect.left, top: top - parentRect.top });

  it('should ask the manager for the position of the cell from the annotation data', () => {
    run();
    expect(manager.getCanvasPositionFromCell).toHaveBeenCalledWith({ row: 4, column: 2 });
  });

  it('should measure the grid and the scale of the WebViewer instance it is given, not whichever WebViewer instance is current', () => {
    run('viewer-2');
    expect(getSpreadsheetEditorRoot).toHaveBeenCalledWith('viewer-2');
    expect(getWebComponentScale).toHaveBeenCalledWith('viewer-2');
  });

  it('should place the popup to the right of the cell, top-aligned with it', () => {
    expectPopupAt(250 + defaultGap, 120);
  });

  it('should flip to the left of the cell when there is no room on the right', () => {
    cellRect = cellAt(650, 120);
    expectPopupAt(650 - defaultGap - popupSize.width, 120);
  });

  it('should align the bottom of the popup with the bottom of the cell when there is no room below', () => {
    cellRect = cellAt(150, 560);
    expectPopupAt(250 + defaultGap, 580 - popupSize.height);
  });

  it('should keep the popup inside the grid when it does not fit on either side', () => {
    popupElement.getBoundingClientRect = () => ({ width: 900, height: 200 });
    expectPopupAt(gridRect.left, 120);
  });

  it('should convert the position to CSS pixels when the Web Component host is scaled', () => {
    getWebComponentScale.mockReturnValue({ scaleX: 2, scaleY: 0.5 });
    expect(run()).toEqual({
      left: Math.round((250 + defaultGap - parentRect.left) / 2),
      top: Math.round((120 - parentRect.top) / 0.5),
      maxHeight: Math.floor((gridRect.bottom - gridRect.top) / 0.5),
    });
  });

  it('should tolerate invalid scale values', () => {
    getWebComponentScale.mockReturnValue({ scaleX: 0, scaleY: Number.NaN });
    expectPopupAt(250 + defaultGap, 120);
  });

  it('should round the position to whole pixels', () => {
    cellRect = cellAt(150.4, 120.6);
    expect(run()).toMatchObject({
      left: Math.round(250.4 + defaultGap - parentRect.left),
      top: Math.round(120.6 - parentRect.top),
    });
  });

  it('should limit the height to the grid, so the popup only scrolls once it fills the grid', () => {
    expect(run().maxHeight).toBe(gridRect.bottom - gridRect.top);
  });

  it('should pin a popup taller than the grid to the top of the grid', () => {
    popupElement.getBoundingClientRect = () => ({ width: 260, height: 900 });
    expect(run()).toMatchObject({ top: gridRect.top - parentRect.top, maxHeight: gridRect.bottom - gridRect.top });
  });

  it.each([
    ['the comment is on another sheet', () => {
      data[SPREADSHEET_SHEET_INDEX_KEY] = '0';
    }],
    ['the cell is scrolled out of view', () => {
      cellRect = cellAt(150, -380);
    }],
    ['the cell has no size, such as in a hidden row', () => {
      cellRect = cellAt(150, 120, 100, 0);
    }],
    ['the manager cannot resolve the cell', () => {
      cellRect = null;
    }],
    ['the editor is unavailable', () => {
      getSpreadsheetEditorRoot.mockReturnValue(null);
    }],
  ])('should return null when %s', (_, setUp) => {
    setUp();
    expect(run()).toBeNull();
  });
});
