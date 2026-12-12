import React from 'react';
import { renderHook, act } from '@testing-library/react-hooks';
import debounce from 'lodash/debounce';
import useReplyAutosave, { replyDraftsByInstance } from './useReplyAutosave';
import useCore from 'hooks/useCore';
import getNotesPanelModeStrategy from 'helpers/getNotesPanelModeStrategy';
import { NotesPanelMode } from 'constants/notesPanelModeStrategies';
import selectors from 'selectors';
import NoteContext from 'components/Note/Context';
import InstanceIdContext from 'src/context/InstanceIdContext';
import { setCurrentInstanceId, resetInstances } from 'core/documentViewers';
import {
  getReplyDraftsForExport,
  clearReplyDraftForExport,
} from 'helpers/replyDraftExportStore';

const mockAnnotationManager = {
  addAnnotations: jest.fn(),
  deleteAnnotations: jest.fn(),
  hasAnnotation: jest.fn(() => true),
  trigger: jest.fn(),
};

const mockCore = {
  getAnnotationManager: jest.fn(() => mockAnnotationManager),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  getCurrentUser: jest.fn(() => 'TestUser'),
  addAnnotations: jest.fn(),
  createAnnotationReply: jest.fn((annotation, text) => ({ ...annotation, text })),
};
jest.mock('lodash/debounce', () => {
  const debounceMock = (fn) => {
    let pending = null;
    const runPending = () => {
      const run = pending;
      pending = null;
      return run?.();
    };
    const debounced = (...args) => {
      pending = () => fn(...args);
      if (debounceMock.deferred) {
        return undefined;
      }
      return runPending();
    };
    debounced.cancel = jest.fn(() => {
      pending = null;
    });
    debounced.flush = jest.fn(runPending);
    return debounced;
  };
  debounceMock.deferred = false;
  return debounceMock;
});

jest.mock('helpers/MentionsManager', () => ({
  getFormattedTextFromDeltas: jest.fn(() => 'Draft reply'),
  extractMentionDataFromStr: jest.fn(() => ({ plainTextValue: 'Draft reply', ids: [] })),
  createMentionReply: jest.fn((annotation, text) => ({ ...annotation, text })),
}));

jest.mock('helpers/setAnnotationRichTextStyle', () => jest.fn());
jest.mock('helpers/ReplyAttachmentManager', () => ({
  setAnnotationAttachments: jest.fn(() => Promise.resolve()),
}));

jest.mock('react-redux', () => ({
  useSelector: jest.fn((selector) => selector({})),
  shallowEqual: jest.fn(),
}));

jest.mock('hooks/useCore', () => jest.fn(() => ({ core: mockCore })));

jest.mock('selectors', () => ({
  getActiveDocumentViewerKey: jest.fn(() => 'viewer-1'),
  getAutosaveEnabled: jest.fn(() => true),
  getAutosaveInterval: jest.fn(() => 100),
  getIsMentionEnabled: jest.fn(() => false),
}));

describe('useReplyAutosave', () => {
  const viewerKey = 'viewer-1';
  const annotationId = 'annotation-1';

  const makeAnnotation = () => ({
    Id: annotationId,
    X: 10,
    Y: 20,
    PageNumber: 1,
    addReply: jest.fn(),
    deleteReply: jest.fn(),
    getCustomData: jest.fn(() => '42'),
  });

  const makeTextareaRef = () => {
    const editor = {
      getText: jest.fn(() => 'Draft reply'),
      getContents: jest.fn(() => ({})),
      setText: jest.fn(),
      getLength: jest.fn(() => 'Pending draft'.length + 1),
      setSelection: jest.fn(),
    };

    return {
      editor,
      current: {
        getEditor: jest.fn(() => editor),
      },
    };
  };

  const renderUseReplyAutosave = ({ annotation, textareaRef, noteContextValue = {}, instanceId = null, modeStrategy, strategyReplyOptions, isReplyAllowed = true }) => {
    const defaultContextValue = {
      isOfficeEditorCommentAnnotation: false,
      setPendingReply: jest.fn(),
      pendingReplyMap: {},
      pendingAttachmentMap: {},
      clearAttachments: jest.fn(),
    };

    const wrapper = ({ children }) => (
      <InstanceIdContext.Provider value={instanceId}>
        <NoteContext.Provider value={{ ...defaultContextValue, ...noteContextValue }}>
          {children}
        </NoteContext.Provider>
      </InstanceIdContext.Provider>
    );

    return {
      ...renderHook(() => useReplyAutosave({ annotation, textareaRef, modeStrategy, strategyReplyOptions, isReplyAllowed }), { wrapper }),
      contextValue: { ...defaultContextValue, ...noteContextValue },
    };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    debounce.deferred = false;
    selectors.getAutosaveEnabled.mockReturnValue(true);
    replyDraftsByInstance.get().clear();
    clearReplyDraftForExport(viewerKey, annotationId);
    window.Core = {
      Annotations: {
        StickyAnnotation: class {
          constructor() {
            this.customData = {};
          }

          setContents = jest.fn();

          setCustomData = jest.fn((key, value) => {
            this.customData[key] = value;
          });

          getCustomData = jest.fn((key) => this.customData[key]);
        },
      },
    };
  });

  afterEach(() => {
    resetInstances();
  });

  it('restores draft content from module cache on mount when autosave is enabled', async () => {
    const annotation = makeAnnotation();
    const textareaRef = makeTextareaRef();
    replyDraftsByInstance.get().set(`${viewerKey}:${annotationId}`, 'Persisted Draft');

    const { result, waitFor } = renderUseReplyAutosave({ annotation, textareaRef });

    await waitFor(() => result.current.localReplyValue === 'Persisted Draft');
    expect(result.current.localReplyValue).toBe('Persisted Draft');
  });

  it('autosaves a non-office reply draft and stores it for export', async () => {
    const annotation = makeAnnotation();
    const textareaRef = makeTextareaRef();
    const { core } = useCore();
    const setPendingReply = jest.fn();

    const { result, waitFor } = renderUseReplyAutosave({
      annotation,
      textareaRef,
      noteContextValue: {
        setPendingReply,
      },
    });

    const annotationManager = core.getAnnotationManager(viewerKey);

    await act(async () => {
      result.current.setLocalReplyValue('Draft reply');
    });

    await waitFor(() => replyDraftsByInstance.get().get(`${viewerKey}:${annotationId}`) === 'Draft reply');
    await waitFor(() => annotationManager.addAnnotations.mock.calls.length > 0);

    expect(replyDraftsByInstance.get().get(`${viewerKey}:${annotationId}`)).toBe('Draft reply');
    expect(getReplyDraftsForExport(viewerKey)[0].replyText).toBe('Draft reply');
    expect(annotationManager.addAnnotations).toHaveBeenCalled();
    expect(setPendingReply).toHaveBeenCalledWith('', annotationId);
  });

  it.each([
    ['autosave disabled', { autosaveEnabled: false, isReplyAllowed: true }],
    ['replies not allowed', { autosaveEnabled: true, isReplyAllowed: false }],
  ])('should preserve a draft and skip commit when %s', async (_reason, options) => {
    selectors.getAutosaveEnabled.mockReturnValue(options.autosaveEnabled);
    const annotation = makeAnnotation();
    const addReply = jest.fn();
    const modeStrategy = getNotesPanelModeStrategy(NotesPanelMode.SPREADSHEET);
    mockCore.getDocumentViewer = jest.fn(() => ({
      getSpreadsheetEditorManager: () => ({ getCommentManager: () => ({ addReply }) }),
    }));
    replyDraftsByInstance.get().set(`${viewerKey}:${annotationId}`, 'Draft reply');

    const { unmount } = renderUseReplyAutosave({
      annotation,
      textareaRef: makeTextareaRef(),
      noteContextValue: { isSpreadsheetEditorCommentAnnotation: true },
      modeStrategy,
      strategyReplyOptions: { isSpreadsheetEditorCommentAnnotation: true },
      isReplyAllowed: options.isReplyAllowed,
    });

    await act(async () => {
      unmount();
    });

    expect(addReply).not.toHaveBeenCalled();
    expect(replyDraftsByInstance.get().get(`${viewerKey}:${annotationId}`)).toBe('Draft reply');
  });

  it('should commit a restored draft through the default strategy when no draft annotation exists', async () => {
    const annotation = makeAnnotation();
    const setPendingReply = jest.fn();
    const clearAttachments = jest.fn();
    const replyAnnotation = { Id: 'committed-reply' };
    mockCore.createAnnotationReply.mockReturnValueOnce(replyAnnotation);
    replyDraftsByInstance.get().set(`${viewerKey}:${annotationId}`, 'Draft reply');

    const { unmount } = renderUseReplyAutosave({
      annotation,
      textareaRef: makeTextareaRef(),
      noteContextValue: { setPendingReply, clearAttachments },
    });

    await act(async () => {
      unmount();
    });

    expect(mockAnnotationManager.trigger).toHaveBeenCalledWith(
      'annotationChanged', [[replyAnnotation], 'modify', {}]
    );
    expect(replyDraftsByInstance.get().has(`${viewerKey}:${annotationId}`)).toBe(false);
    expect(setPendingReply).toHaveBeenCalledWith('', annotationId);
    expect(clearAttachments).toHaveBeenCalledWith(annotationId);
  });

  it('should not commit Office Editor autosaved draft on unmount', async () => {
    const annotation = makeAnnotation();
    const modeStrategy = getNotesPanelModeStrategy(NotesPanelMode.OFFICE_EDITOR);
    replyDraftsByInstance.get().set(`${viewerKey}:${annotationId}`, 'Draft reply');

    const { unmount } = renderUseReplyAutosave({
      annotation,
      textareaRef: makeTextareaRef(),
      noteContextValue: {
        isOfficeEditorCommentAnnotation: true,
      },
      modeStrategy,
      strategyReplyOptions: { isOfficeEditorCommentAnnotation: true },
    });

    await act(async () => {
      unmount();
    });

    expect(replyDraftsByInstance.get().get(`${viewerKey}:${annotationId}`)).toBe('Draft reply');
  });

  it('should commit a Spreadsheet autosaved reply through its mode strategy on unmount', async () => {
    const annotation = makeAnnotation();
    const modeStrategy = getNotesPanelModeStrategy(NotesPanelMode.SPREADSHEET);
    const textareaRef = makeTextareaRef();
    const setPendingReply = jest.fn();
    const clearAttachments = jest.fn();
    replyDraftsByInstance.get().set(`${viewerKey}:${annotationId}`, 'Draft reply');

    const officeReply = jest.fn().mockResolvedValue(undefined);
    mockCore.getDocumentViewer = jest.fn(() => ({
      getSpreadsheetEditorManager: () => ({ getCommentManager: () => ({ addReply: officeReply }) }),
    }));
    const { unmount } = renderUseReplyAutosave({
      annotation,
      textareaRef,
      noteContextValue: {
        isSpreadsheetEditorCommentAnnotation: true,
        setPendingReply,
        clearAttachments,
      },
      modeStrategy,
      strategyReplyOptions: {
        isSpreadsheetEditorCommentAnnotation: true,
        spreadsheetEditorEditMode: 'editing',
      },
      isReplyAllowed: true,
    });

    await act(async () => {
      unmount();
    });

    expect(officeReply).toHaveBeenCalledWith(annotationId, 'Draft reply');
    expect(replyDraftsByInstance.get().get(`${viewerKey}:${annotationId}`)).toBeUndefined();
    expect(setPendingReply).toHaveBeenCalledWith('', annotationId);
    expect(clearAttachments).toHaveBeenCalledWith(annotationId);
  });

  it('should not commit a Spreadsheet autosaved reply when posting fails', async () => {
    const annotation = makeAnnotation();
    const modeStrategy = getNotesPanelModeStrategy(NotesPanelMode.SPREADSHEET);
    const replyManager = { addReply: jest.fn().mockRejectedValue(new Error('Post failed')) };
    mockCore.getDocumentViewer = jest.fn(() => ({
      getSpreadsheetEditorManager: () => ({ getCommentManager: () => replyManager }),
    }));
    replyDraftsByInstance.get().set(`${viewerKey}:${annotationId}`, 'Draft reply');

    const { unmount } = renderUseReplyAutosave({
      annotation,
      textareaRef: makeTextareaRef(),
      noteContextValue: { isSpreadsheetEditorCommentAnnotation: true },
      modeStrategy,
      strategyReplyOptions: { isSpreadsheetEditorCommentAnnotation: true },
      isReplyAllowed: true,
    });

    await act(async () => {
      unmount();
    });

    expect(replyManager.addReply).toHaveBeenCalledWith(annotationId, 'Draft reply');
    expect(mockCore.getAnnotationManager).not.toHaveBeenCalledWith(viewerKey);
    expect(replyDraftsByInstance.get().get(`${viewerKey}:${annotationId}`)).toBe('Draft reply');
  });

  it('should keep a sibling instance\'s stored drafts when this instance\'s document is unloaded', () => {
    const textareaRef = makeTextareaRef();
    replyDraftsByInstance.get(2).set(`${viewerKey}:${annotationId}`, 'Sibling draft');
    setCurrentInstanceId(2);

    renderUseReplyAutosave({ annotation: makeAnnotation(), textareaRef, instanceId: 1 });
    const onUnloaded = mockCore.addEventListener.mock.calls.find(([event]) => event === 'documentUnloaded')[1];
    act(() => onUnloaded());

    expect(replyDraftsByInstance.get(2).get(`${viewerKey}:${annotationId}`)).toBe('Sibling draft');
    expect(replyDraftsByInstance.get(1).size).toBe(0);
  });

  it('should export a debounced draft under its own instance when a sibling is ambient as the timer fires', () => {
    debounce.deferred = true;
    const textareaRef = makeTextareaRef();
    const { unmount } = renderUseReplyAutosave({ annotation: makeAnnotation(), textareaRef, instanceId: 1 });

    setCurrentInstanceId(2);
    unmount();

    expect(getReplyDraftsForExport(viewerKey, 1)).toHaveLength(1);
    expect(getReplyDraftsForExport(viewerKey, 2)).toHaveLength(0);
  });

  it('does not restore a draft keyed to a different viewer', async () => {
    const annotation = makeAnnotation();
    const textareaRef = makeTextareaRef();
    // Store a draft under a different viewer key — must not bleed into viewer-1.
    replyDraftsByInstance.get().set(`viewer-2:${annotationId}`, 'Other viewer draft');

    const { result } = renderUseReplyAutosave({ annotation, textareaRef });

    expect(result.current.localReplyValue).toBe('');
  });

  it('restores from pending reply map when autosave cache is empty', async () => {
    const annotation = makeAnnotation();
    const textareaRef = makeTextareaRef();

    const { result, waitFor } = renderUseReplyAutosave({
      annotation,
      textareaRef,
      noteContextValue: {
        pendingReplyMap: {
          [annotationId]: 'Pending draft',
        },
      },
    });

    await waitFor(() => {
      expect(result.current.localReplyValue).toBe('Pending draft');
    });
    await waitFor(() => {
      expect(textareaRef.editor.setText).toHaveBeenCalledWith('Pending draft');
      expect(textareaRef.editor.setSelection).toHaveBeenCalledWith('Pending draft'.length, 0);
    });
  });

  it('restores from pending reply map when autosave is disabled', async () => {
    selectors.getAutosaveEnabled.mockReturnValue(false);
    const annotation = makeAnnotation();
    const textareaRef = makeTextareaRef();

    const { result, waitFor } = renderUseReplyAutosave({
      annotation,
      textareaRef,
      noteContextValue: {
        pendingReplyMap: {
          [annotationId]: 'Pending draft autosave off',
        },
      },
    });

    await waitFor(() => {
      expect(result.current.localReplyValue).toBe('Pending draft autosave off');
    });
  });

  it('autosaves a draft when the annotation is deselected before the autosave interval elapses', async () => {
    debounce.deferred = true;
    const annotation = makeAnnotation();
    const textareaRef = makeTextareaRef();
    const { core } = useCore();
    const annotationManager = core.getAnnotationManager(viewerKey);

    const { result, unmount } = renderUseReplyAutosave({ annotation, textareaRef });

    await act(async () => {
      result.current.setLocalReplyValue('Draft reply');
    });

    // Nothing is persisted yet because the debounce interval has not elapsed.
    expect(replyDraftsByInstance.get().get(`${viewerKey}:${annotationId}`)).toBeUndefined();

    await act(async () => {
      unmount();
    });

    expect(annotationManager.addAnnotations).toHaveBeenCalled();
    expect(annotationManager.trigger).toHaveBeenCalledWith(
      'annotationChanged',
      [[expect.anything()], 'modify', expect.objectContaining({ source: expect.any(String) })],
    );
    expect(replyDraftsByInstance.get().get(`${viewerKey}:${annotationId}`)).toBeUndefined();
  });
});
