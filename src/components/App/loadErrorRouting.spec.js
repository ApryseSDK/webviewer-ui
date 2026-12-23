import { getLoadErrorMessage, shouldHandleLoadError } from './loadErrorRouting';

describe('getLoadErrorMessage', () => {
  it('should use the generic load error for a technical spreadsheet engine message', () => {
    expect(getLoadErrorMessage({
      error: { type: 'SpreadsheetEditorLoadError', message: 'Error parsing excel file' },
    })).toBe('message.loadError');
  });

  it.each([
    ['File does not exist', 'message.notSupported'],
    ['Connection lost', 'Connection lost'],
    [{ type: 'InvalidPDF' }, 'message.badDocument'],
    [undefined, undefined],
  ])('should map the load error %p to %p', (error, message) => {
    expect(getLoadErrorMessage(error)).toBe(message);
  });
});

describe('loadErrorRouting', () => {
  it('should handle legacy load errors without a document viewer ID', () => {
    expect(shouldHandleLoadError(undefined, {})).toBe(true);
  });

  it('should handle load errors from document viewers owned by the current instance', () => {
    const core = {
      getDocumentViewers: () => [
        { getID: () => 'instance-1-viewer-1' },
        { id: 'instance-1-viewer-2' },
      ],
    };

    expect(shouldHandleLoadError('instance-1-viewer-2', core)).toBe(true);
  });

  it('should ignore load errors from another multi-viewer instance', () => {
    const core = {
      getDocumentViewers: () => [
        { getID: () => 'instance-1-viewer-1' },
        { getID: () => 'instance-1-viewer-2' },
      ],
    };

    expect(shouldHandleLoadError('instance-2-viewer-1', core)).toBe(false);
  });

  it('should use the supplied document viewer key instead of shared active viewers', () => {
    const firstInstanceViewer = { getID: () => 'instance-1-viewer-1' };
    const secondInstanceViewer = { getID: () => 'instance-2-viewer-1' };
    const core = {
      getDocumentViewer: (key) => key === 1 ? firstInstanceViewer : secondInstanceViewer,
      getDocumentViewers: () => [firstInstanceViewer, secondInstanceViewer],
    };

    expect(shouldHandleLoadError('instance-1-viewer-1', core, 1)).toBe(true);
    expect(shouldHandleLoadError('instance-2-viewer-1', core, 1)).toBe(false);
  });

  it('should fall back to the current document viewer when getDocumentViewers is unavailable', () => {
    const core = {
      getDocumentViewer: () => ({ getID: () => 2 }),
    };

    expect(shouldHandleLoadError('2', core)).toBe(true);
  });
});
