import React from 'react';
import { renderHook, act } from '@testing-library/react-hooks';
import useOnContentEditHistoryUndoRedoChanged from './useOnContentEditHistoryUndoRedoChanged';
import core from 'core';

jest.mock('core');

const mockContentEdit = {
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
};

const MockComponent = ({ children }) => (<div>{children}</div>);
const wrapper = withProviders(MockComponent);

describe('useOnContentEditHistoryUndoRedoChanged hook', () => {
  beforeAll(() => {
    window.Core = {
      ContentEdit: mockContentEdit,
    };

    core.addEventListener = jest.fn();
    core.getDocumentViewer = jest.fn().mockReturnValue({
      getContentEditManager: jest.fn().mockReturnValue({
        undo: jest.fn(),
        redo: jest.fn(),
      }),
      getContentEditHistoryManager: jest.fn().mockReturnValue({
        undo: jest.fn(),
        redo: jest.fn(),
        canUndo: jest.fn().mockReturnValue(true),
        canRedo: jest.fn().mockReturnValue(true),
      }),

    });
  });

  afterAll(() => {
    delete window.Core;
  });

  it('adds event listeners to Undo Redo Status Changed', () => {
    // Mocking addEventListener
    const { result } = renderHook(function() {
      return useOnContentEditHistoryUndoRedoChanged();
    }, { wrapper });

    expect(result.error).toBeUndefined();
    expect(mockContentEdit.addEventListener).toBeCalledWith('undoRedoStatusChanged', expect.any(Function));
  });

  it('removes event listeners to Undo Redo Status Changed when component is unmounted', () => {
    const { result, unmount } = renderHook(function() {
      return useOnContentEditHistoryUndoRedoChanged();
    }, { wrapper });

    expect(result.error).toBeUndefined();
    unmount();

    expect(mockContentEdit.removeEventListener).toBeCalledWith('undoRedoStatusChanged', expect.any(Function));
  });

  describe('when undo or redo fails', () => {
    let originalGetDocumentViewer;
    let contentEditManager;
    let errorSpy;

    // Fires the most recently registered undoRedoStatusChanged listener, as Core does when history changes.
    const fireUndoRedoStatusChanged = () => {
      const calls = mockContentEdit.addEventListener.mock.calls
        .filter(([eventName]) => eventName === 'undoRedoStatusChanged');
      const listener = calls[calls.length - 1][1];
      act(() => {
        listener();
      });
    };

    beforeEach(() => {
      originalGetDocumentViewer = core.getDocumentViewer;
      contentEditManager = {
        undo: jest.fn().mockRejectedValue(new Error('undo failed')),
        redo: jest.fn().mockRejectedValue(new Error('redo failed')),
      };
      core.getDocumentViewer = jest.fn().mockReturnValue({
        getContentEditManager: jest.fn().mockReturnValue(contentEditManager),
        getContentEditHistoryManager: jest.fn().mockReturnValue({
          canUndo: jest.fn().mockReturnValue(true),
          canRedo: jest.fn().mockReturnValue(true),
        }),
      });
      mockContentEdit.addEventListener.mockClear();
      errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
      core.getDocumentViewer = originalGetDocumentViewer;
      errorSpy.mockRestore();
    });

    it('should resolve and log an error when undo rejects', async () => {
      const { result } = renderHook(() => useOnContentEditHistoryUndoRedoChanged(), { wrapper });
      fireUndoRedoStatusChanged();
      expect(result.current.canUndo).toBe(true);

      await expect(result.current.handleUndo()).resolves.toBeUndefined();

      expect(contentEditManager.undo).toHaveBeenCalledTimes(1);
      expect(errorSpy).toHaveBeenCalledWith('Content edit undo failed: ', expect.any(Error));
    });

    it('should resolve and log an error when redo rejects', async () => {
      const { result } = renderHook(() => useOnContentEditHistoryUndoRedoChanged(), { wrapper });
      fireUndoRedoStatusChanged();
      expect(result.current.canRedo).toBe(true);

      await expect(result.current.handleRedo()).resolves.toBeUndefined();

      expect(contentEditManager.redo).toHaveBeenCalledTimes(1);
      expect(errorSpy).toHaveBeenCalledWith('Content edit redo failed: ', expect.any(Error));
    });

    it('should not call undo or redo before the history reports they are available', async () => {
      const { result } = renderHook(() => useOnContentEditHistoryUndoRedoChanged(), { wrapper });

      await result.current.handleUndo();
      await result.current.handleRedo();

      expect(contentEditManager.undo).not.toHaveBeenCalled();
      expect(contentEditManager.redo).not.toHaveBeenCalled();
      expect(errorSpy).not.toHaveBeenCalled();
    });
  });
});
