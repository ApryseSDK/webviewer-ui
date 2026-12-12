import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ReplyArea from './ReplyArea';
import NoteContext from 'components/Note/Context';
import useReplyAutosave from 'hooks/useReplyAutosave/useReplyAutosave';
import { setAnnotationAttachments } from 'helpers/ReplyAttachmentManager';
import Events from 'constants/events';

const mockSpreadsheetAddReply = jest.fn();
const mockAnnotationChangedTrigger = jest.fn();
const mockAddAnnotations = jest.fn();
const mockCreateMentionReply = jest.fn();
const mockTextareaFocus = jest.fn();

jest.mock('hooks/useCore', () => () => ({
  core: {
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    getOfficeEditor: jest.fn(() => ({
      getCommentManager: jest.fn(() => ({ addCommentReply: jest.fn() })),
    })),
    getDocumentViewer: jest.fn(() => ({
      getSpreadsheetEditorManager: jest.fn(() => ({
        getCommentManager: jest.fn(() => ({ addReply: mockSpreadsheetAddReply })),
      })),
    })),
    getAnnotationManager: jest.fn(() => ({ trigger: mockAnnotationChangedTrigger })),
    createAnnotationReply: jest.fn(() => ({ Id: 'reply-1' })),
    addAnnotations: mockAddAnnotations,
  },
}));

jest.mock('hooks/useReplyAutosave/useReplyAutosave');
jest.mock('helpers/MentionsManager', () => ({
  getFormattedTextFromDeltas: jest.fn(() => 'reply text'),
  createMentionReply: (...args) => mockCreateMentionReply(...args),
}));
jest.mock('helpers/setAnnotationRichTextStyle', () => jest.fn());
jest.mock('helpers/ReplyAttachmentManager', () => ({
  setAnnotationAttachments: jest.fn(() => Promise.resolve()),
}));

jest.mock('components/NoteTextarea', () => {
  const React = require('react');
  const mockEditor = {
    getContents: jest.fn(() => ({ ops: [] })),
    getLength: jest.fn(() => 1),
    setText: jest.fn(),
    setSelection: jest.fn(),
  };
  const MockNoteTextarea = React.forwardRef(({ value, onChange }, ref) => {
    const mockTextarea = {
      getEditor: jest.fn(() => mockEditor),
      focus: mockTextareaFocus,
      editor: {
        setSelection: jest.fn(),
      },
    };

    if (typeof ref === 'function') {
      ref(mockTextarea);
    } else if (ref) {
      ref.current = mockTextarea;
    }

    return React.createElement('input', {
      'data-testid': 'note-textarea',
      value: value || '',
      onChange: (e) => onChange(e.target.value),
    });
  });
  MockNoteTextarea.displayName = 'MockNoteTextarea';
  MockNoteTextarea.mockEditor = mockEditor;
  return MockNoteTextarea;
});

jest.mock('components/Button', () => {
  const MockButton = ({ disabled, onClick, title }) => (
    <button type="button" disabled={disabled} onClick={onClick}>
      {title}
    </button>
  );
  MockButton.displayName = 'MockButton';
  return MockButton;
});

const createContextValue = (overrides = {}) => ({
  isContentEditable: false,
  isSelected: true,
  pendingReplyMap: {},
  setPendingReply: jest.fn(),
  isExpandedFromSearch: false,
  scrollToSelectedAnnot: false,
  setCurAnnotId: jest.fn(),
  pendingAttachmentMap: {},
  clearAttachments: jest.fn(),
  deleteAttachment: jest.fn(),
  isOfficeEditorCommentAnnotation: false,
  ...overrides,
});

const createAnnotation = () => ({
  Id: 'a1',
  X: 1,
  Y: 1,
  PageNumber: 1,
  addReply: jest.fn(),
  deleteReply: jest.fn(),
  getCustomData: jest.fn(),
});

const createAutosaveValue = (overrides = {}) => ({
  localReplyValue: '',
  setLocalReplyValue: jest.fn(),
  showAutosaved: false,
  isSubmitClickRef: { current: false },
  clearDraft: jest.fn(),
  ...overrides,
});

const renderComponent = (autosaveValue, contextValue, props = {}, stateOverrides = {}) => {
  useReplyAutosave.mockReturnValue(autosaveValue);
  const TestReplyArea = withProviders(ReplyArea, {
    viewer: {
      autosaveEnabled: true,
      autosaveInterval: 100,
      isOfficeEditorMode: !!contextValue.isOfficeEditorCommentAnnotation,
      isSpreadsheetEditorModeEnabled: !!contextValue.isSpreadsheetEditorCommentAnnotation,
      ...stateOverrides.viewer,
    },
    officeEditor: {
      editMode: 'editing',
      ...stateOverrides.officeEditor,
    },
    spreadsheetEditor: {
      editMode: 'editing',
      ...stateOverrides.spreadsheetEditor,
    },
  });

  return render(
    <NoteContext.Provider value={contextValue}>
      <TestReplyArea annotation={createAnnotation()} {...props} />
    </NoteContext.Provider>
  );
};

describe('ReplyArea autosave integration', () => {
  afterEach(() => {
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  it('keeps focus on spreadsheet cells during automatic comment expansion', () => {
    jest.useFakeTimers();
    const noteTextareaModule = require('components/NoteTextarea');
    const contextValue = createContextValue({
      scrollToSelectedAnnot: true,
      isSpreadsheetEditorCommentAnnotation: true,
    });

    // autoFocusNoteOnAnnotationSelection is explicitly enabled so the assertion below
    // exercises the suppression guard rather than an already-disabled focus path.
    renderComponent(createAutosaveValue(), contextValue, {}, {
      viewer: {
        autoFocusNoteOnAnnotationSelection: true,
      },
    });

    // ReplyArea schedules deferred autofocus/setSelection after mount; flush pending timers.
    act(() => {
      jest.runOnlyPendingTimers();
    });

    expect(mockTextareaFocus).not.toHaveBeenCalled();
    expect(noteTextareaModule.mockEditor.setSelection).not.toHaveBeenCalled();
  });

  it('focuses the reply input when note editing is explicitly triggered', () => {
    const contextValue = createContextValue({
      scrollToSelectedAnnot: true,
      isSpreadsheetEditorCommentAnnotation: true,
    });

    renderComponent(createAutosaveValue(), contextValue, {}, {
      viewer: {
        isNoteEditing: true,
        autoFocusNoteOnAnnotationSelection: true,
      },
    });

    expect(mockTextareaFocus).toHaveBeenCalled();
  });

  it('should submit ordinary replies through the annotation manager', async () => {
    const contextValue = createContextValue({
      pendingReplyMap: { a1: 'reply text' },
      setPendingReply: jest.fn(),
      clearAttachments: jest.fn(),
    });
    const clearDraft = jest.fn();
    const autosaveValue = createAutosaveValue({ localReplyValue: 'reply text', clearDraft });
    const annotation = createAnnotation();
    const TestReplyArea = withProviders(ReplyArea, {
      viewer: { autosaveEnabled: true },
    });
    useReplyAutosave.mockReturnValue(autosaveValue);

    render(
      <NoteContext.Provider value={contextValue}>
        <TestReplyArea annotation={annotation} />
      </NoteContext.Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'action.submit' }));

    await waitFor(() => {
      expect(mockAnnotationChangedTrigger).toHaveBeenCalledWith(
        'annotationChanged',
        [[expect.objectContaining({ Id: 'reply-1' })], 'modify', {}]
      );
    });
    expect(clearDraft).toHaveBeenCalledTimes(1);
    expect(useReplyAutosave).toHaveBeenLastCalledWith(expect.objectContaining({ isReplyAllowed: true }));
    expect(contextValue.setPendingReply).toHaveBeenCalledWith('', 'a1');
    expect(contextValue.clearAttachments).toHaveBeenCalledWith('a1');
  });

  it('should hide the reply input when the annotation is not selected', () => {
    renderComponent(createAutosaveValue(), createContextValue({ isSelected: false }));
    expect(screen.queryByTestId('note-textarea')).not.toBeInTheDocument();
  });

  it.each([
    ['document read-only', { isReadOnly: true }],
    ['global reply-disabled', { disabledElements: { noteReply: { disabled: true } } }],
    ['annotation reply-disabled', { isReplyDisabledFunc: () => true }],
  ])('should hide the reply input when %s', (_reason, viewerState) => {
    renderComponent(createAutosaveValue(), createContextValue(), {}, { viewer: viewerState });
    expect(useReplyAutosave).toHaveBeenLastCalledWith(expect.objectContaining({ isReplyAllowed: false }));
    expect(screen.queryByTestId('note-textarea')).not.toBeInTheDocument();
  });

  it('should use mention reply creation when mention support is enabled', async () => {
    const replyAnnotation = { Id: 'mention-reply' };
    mockCreateMentionReply.mockReturnValue(replyAnnotation);
    const contextValue = createContextValue({
      pendingReplyMap: { a1: 'reply text' },
      setPendingReply: jest.fn(),
    });
    const TestReplyArea = withProviders(ReplyArea, {
      viewer: { userData: { userId: 'user-1' } },
    });
    useReplyAutosave.mockReturnValue(createAutosaveValue({ localReplyValue: 'reply text' }));

    render(
      <NoteContext.Provider value={contextValue}>
        <TestReplyArea annotation={createAnnotation()} />
      </NoteContext.Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'action.submit' }));

    await waitFor(() => expect(mockAddAnnotations).toHaveBeenCalledWith([replyAnnotation], 1));
  });

  it('should submit Spreadsheet replies through CommentManager.addReply', async () => {
    mockSpreadsheetAddReply.mockReturnValue({});
    const setPendingReply = jest.fn();
    const clearAttachments = jest.fn();
    const DRAFT_REPLY_VALUE = 'draft reply';
    const contextValue = createContextValue({
      isSpreadsheetEditorCommentAnnotation: true,
      isOfficeEditorCommentAnnotation: false,
      pendingReplyMap: { a1: DRAFT_REPLY_VALUE },
      setPendingReply,
      clearAttachments,
    });

    renderComponent(createAutosaveValue({ localReplyValue: DRAFT_REPLY_VALUE }), contextValue, {}, {
      spreadsheetEditor: {
        editMode: 'editing',
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'action.submit' }));

    await waitFor(() => {
      expect(mockSpreadsheetAddReply).toHaveBeenCalledWith('a1', 'reply text');
    });

    expect(setPendingReply).toHaveBeenCalledWith('', 'a1');
    expect(clearAttachments).toHaveBeenCalledWith('a1');
  });

  it('should preserve the Spreadsheet reply draft when posting fails', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSpreadsheetAddReply.mockRejectedValueOnce(new Error('Posting failed'));
    const setPendingReply = jest.fn();
    const clearAttachments = jest.fn();
    const clearDraft = jest.fn();
    const contextValue = createContextValue({
      isSpreadsheetEditorCommentAnnotation: true,
      pendingReplyMap: { a1: 'draft reply' },
      setPendingReply,
      clearAttachments,
    });
    const isSubmitClickRef = { current: false };

    renderComponent(createAutosaveValue({ localReplyValue: 'draft reply', clearDraft, isSubmitClickRef }), contextValue);
    fireEvent.click(screen.getByRole('button', { name: 'action.submit' }));

    await waitFor(() => expect(warnSpy).toHaveBeenCalledWith('Failed to post reply', expect.any(Error)));
    expect(clearDraft).not.toHaveBeenCalled();
    expect(setPendingReply).not.toHaveBeenCalled();
    expect(clearAttachments).not.toHaveBeenCalled();
    expect(isSubmitClickRef.current).toBe(false);
    warnSpy.mockRestore();
  });

  it('should hide the reply input for Spreadsheet comments in view mode', () => {
    const contextValue = createContextValue({
      isSpreadsheetEditorCommentAnnotation: true,
      isOfficeEditorCommentAnnotation: false,
      pendingReplyMap: { a1: '' },
    });

    renderComponent(createAutosaveValue({ localReplyValue: '' }), contextValue, {}, {
      spreadsheetEditor: {
        editMode: 'viewOnly',
      },
    });

    expect(screen.queryByTestId('note-textarea')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'action.submit' })).not.toBeInTheDocument();
  });

  it('should dispatch the autosaved event when autosave is enabled and the hook marks saved state', async () => {
    const dispatchEventSpy = jest.spyOn(window, 'dispatchEvent');
    const contextValue = createContextValue();
    renderComponent(createAutosaveValue({ showAutosaved: true }), contextValue);

    await waitFor(() => {
      expect(dispatchEventSpy).toHaveBeenCalled();
    });

    const autosavedEvent = dispatchEventSpy.mock.calls[0][0];
    expect(autosavedEvent.type).toBe(Events.NOTE_AUTOSAVED);
    expect(autosavedEvent.detail.annotationId).toBe('a1');
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();

    dispatchEventSpy.mockRestore();
  });

  it('should disable the submit button when the local reply value is empty', () => {
    const contextValue = createContextValue();
    renderComponent(createAutosaveValue({ localReplyValue: '' }), contextValue);

    expect(screen.getByRole('button', { name: 'action.submit' })).toBeDisabled();
  });

  it('should route textarea changes through autosave local state and pending reply callbacks', () => {
    const setLocalReplyValue = jest.fn();
    const setPendingReply = jest.fn();
    const onPendingReplyChange = jest.fn();
    const contextValue = createContextValue({ setPendingReply });

    renderComponent(
      createAutosaveValue({
        localReplyValue: '',
        setLocalReplyValue,
      }),
      contextValue,
      { onPendingReplyChange }
    );

    fireEvent.change(screen.getByTestId('note-textarea'), {
      target: { value: 'draft reply' },
    });

    expect(setLocalReplyValue).toHaveBeenCalledWith('draft reply');
    expect(setPendingReply).toHaveBeenCalledWith('reply text', 'a1');
    expect(onPendingReplyChange).toHaveBeenCalledTimes(1);
  });

  it('should reset submit state when an empty reply is submitted', () => {
    const mentionsManager = require('helpers/MentionsManager');
    mentionsManager.getFormattedTextFromDeltas.mockReturnValueOnce('   ');
    const isSubmitClickRef = { current: true };

    renderComponent(createAutosaveValue({ localReplyValue: 'draft', isSubmitClickRef }), createContextValue());
    fireEvent.submit(screen.getByTestId('note-textarea').closest('form'));

    expect(isSubmitClickRef.current).toBe(false);
    expect(mockAnnotationChangedTrigger).not.toHaveBeenCalled();
  });

  it('should keep textarea changes out of the pending reply while submission is in progress', () => {
    const setLocalReplyValue = jest.fn();
    const setPendingReply = jest.fn();
    const contextValue = createContextValue({ setPendingReply });

    renderComponent(
      createAutosaveValue({
        localReplyValue: 'draft',
        isSubmitClickRef: { current: true },
        setLocalReplyValue,
      }),
      contextValue
    );

    fireEvent.change(screen.getByTestId('note-textarea'), { target: { value: 'edited' } });

    expect(setLocalReplyValue).not.toHaveBeenCalled();
    expect(setPendingReply).not.toHaveBeenCalled();
  });

  it('should normalize empty editor content to an empty pending reply value', () => {
    const mentionsManager = require('helpers/MentionsManager');
    mentionsManager.getFormattedTextFromDeltas.mockReturnValueOnce('   ');

    const setPendingReply = jest.fn();
    const contextValue = createContextValue({ setPendingReply });

    renderComponent(
      createAutosaveValue({
        localReplyValue: '',
      }),
      contextValue
    );

    fireEvent.change(screen.getByTestId('note-textarea'), {
      target: { value: 'x' },
    });

    expect(setPendingReply).toHaveBeenCalledWith('', 'a1');
  });

  it('should use the pendingReplyMap value for the Office Editor reply input', () => {
    const contextValue = createContextValue({
      isOfficeEditorCommentAnnotation: true,
      pendingReplyMap: { a1: 'pending office draft' },
    });

    renderComponent(createAutosaveValue(), contextValue);

    expect(screen.getByTestId('note-textarea')).toHaveValue('pending office draft');
  });

  it('should route Office Editor textarea changes directly to the pending reply map', () => {
    const setLocalReplyValue = jest.fn();
    const setPendingReply = jest.fn();
    const onPendingReplyChange = jest.fn();
    const contextValue = createContextValue({
      isOfficeEditorCommentAnnotation: true,
      setPendingReply,
      pendingReplyMap: { a1: '' },
    });

    renderComponent(
      createAutosaveValue({
        localReplyValue: '',
        setLocalReplyValue,
      }),
      contextValue,
      { onPendingReplyChange }
    );

    fireEvent.change(screen.getByTestId('note-textarea'), {
      target: { value: 'office draft reply' },
    });

    expect(setPendingReply).toHaveBeenCalledWith('office draft reply', 'a1');
    expect(setLocalReplyValue).not.toHaveBeenCalled();
    expect(onPendingReplyChange).toHaveBeenCalledTimes(1);
  });

  it('should keep draft state intact when non-Office reply submission fails', async () => {
    const noteTextareaModule = require('components/NoteTextarea');
    const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const clearDraft = jest.fn();
    const setPendingReply = jest.fn();
    const clearAttachments = jest.fn();
    const autosaveValue = createAutosaveValue({
      localReplyValue: 'draft reply',
      clearDraft,
      isSubmitClickRef: { current: false },
    });
    const contextValue = createContextValue({
      setPendingReply,
      clearAttachments,
      pendingReplyMap: { a1: 'draft reply' },
    });
    const error = new Error('Failed to attach files');

    setAnnotationAttachments.mockRejectedValueOnce(error);

    renderComponent(autosaveValue, contextValue);

    fireEvent.click(screen.getByRole('button', { name: 'action.submit' }));

    await waitFor(() => {
      expect(consoleWarnSpy).toHaveBeenCalledWith('Failed to post reply', error);
    });

    expect(clearDraft).not.toHaveBeenCalled();
    expect(setPendingReply).not.toHaveBeenCalled();
    expect(clearAttachments).not.toHaveBeenCalled();
    expect(noteTextareaModule.mockEditor.setText).not.toHaveBeenCalled();

    consoleWarnSpy.mockRestore();
  });
});
