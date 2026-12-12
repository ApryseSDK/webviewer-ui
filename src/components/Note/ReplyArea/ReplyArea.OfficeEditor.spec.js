import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react';
import ReplyArea from './ReplyArea';
import NoteContext from 'components/Note/Context';
import useCore from 'hooks/useCore';
import mentionsManager from 'helpers/MentionsManager';

jest.mock('hooks/useCore');
jest.mock('helpers/MentionsManager');
jest.mock('components/NoteTextarea', () => {
  const React = require('react');
  const MockNoteTextarea = React.forwardRef((props, ref) => {
    const mockEditor = {
      getContents: () => ({ ops: [] }),
      getLength: () => 1,
      setText: () => {}
    };
    const mockTextarea = {
      getEditor: () => mockEditor,
      editor: { setSelection: jest.fn() },
    };

    if (typeof ref === 'function') {
      ref(mockTextarea);
    } else if (ref) {
      ref.current = mockTextarea;
    }

    return <div data-testid="note-textarea" {...props} />;
  });
  MockNoteTextarea.displayName = 'MockNoteTextarea';
  return MockNoteTextarea;
});

jest.mock('components/Button', () => {
  const MockButton = ({ onClick, disabled, title }) => (
    <button onClick={onClick} disabled={disabled} type="button">
      {title}
    </button>
  );
  MockButton.displayName = 'MockButton';
  return MockButton;
});

jest.mock('actions', () => ({
  finishNoteEditing: jest.fn(() => ({ type: 'FINISH_NOTE_EDITING' })),
}));

describe('ReplyArea (Office Editor)', () => {
  let addCommentReplyMock;

  beforeEach(() => {
    addCommentReplyMock = jest.fn().mockResolvedValue(undefined);
    useCore.mockReturnValue({
      core: {
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        getOfficeEditor: () => ({
          getCommentManager: () => ({ addCommentReply: addCommentReplyMock }),
        }),
      },
    });
    mentionsManager.getFormattedTextFromDeltas.mockReturnValue('Reply text');
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const createAnnotation = (officeEditorCommentUID) => ({
    Id: 100,
    getCustomData: jest.fn((key) => key === 'officeEditorCommentUID' ? officeEditorCommentUID : undefined),
  });

  const createContextValue = (overrides = {}) => ({
    isContentEditable: false,
    isSelected: true,
    pendingReplyMap: { 100: 'draft' },
    setPendingReply: jest.fn(),
    isExpandedFromSearch: false,
    scrollToSelectedAnnot: false,
    setCurAnnotId: jest.fn(),
    pendingAttachmentMap: {},
    clearAttachments: jest.fn(),
    deleteAttachment: jest.fn(),
    isOfficeEditorCommentAnnotation: true,
    ...overrides,
  });

  const renderReplyArea = (annotation, contextOverrides = {}, stateOverrides = {}) => {
    const contextValue = createContextValue(contextOverrides);
    const TestReplyAreaWithState = withProviders(ReplyArea, {
      viewer: { isOfficeEditorMode: true, ...stateOverrides.viewer },
      officeEditor: { editMode: 'editing', ...stateOverrides.officeEditor },
    });
    return {
      ...render(
        <NoteContext.Provider value={contextValue}>
          <TestReplyAreaWithState annotation={annotation} />
        </NoteContext.Provider>
      ),
      contextValue,
    };
  };

  it('should post a reply using officeEditorCommentUID from annotation customData as parentId', async () => {
    const setPendingReply = jest.fn();
    const clearAttachments = jest.fn();
    const { container } = renderReplyArea(createAnnotation('42'), {
      setPendingReply,
      clearAttachments,
    });

    fireEvent.submit(container.querySelector('form'));

    await waitFor(() => {
      expect(addCommentReplyMock).toHaveBeenCalledTimes(1);
      expect(addCommentReplyMock).toHaveBeenCalledWith(42, 'Reply text');
    });
    expect(setPendingReply).toHaveBeenCalledWith('', 100);
    expect(clearAttachments).toHaveBeenCalledWith(100);
  });

  it('should preserve the Office reply draft when posting fails', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    addCommentReplyMock.mockRejectedValueOnce(new Error('Posting failed'));
    const setPendingReply = jest.fn();
    const clearAttachments = jest.fn();
    const { container } = renderReplyArea(createAnnotation('42'), {
      setPendingReply,
      clearAttachments,
    });

    fireEvent.submit(container.querySelector('form'));

    await waitFor(() => expect(addCommentReplyMock).toHaveBeenCalledTimes(1));
    expect(setPendingReply).not.toHaveBeenCalled();
    expect(clearAttachments).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('should not post reply when officeEditorCommentUID is not a valid number', async () => {
    const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
    const annotation = createAnnotation('invalid-id');
    const { container } = renderReplyArea(annotation);

    fireEvent.submit(container.querySelector('form'));

    await waitFor(() => {
      expect(consoleWarnSpy).toHaveBeenCalledWith('Invalid annotation id value: invalid-id');
    });
    expect(addCommentReplyMock).not.toHaveBeenCalled();
    consoleWarnSpy.mockRestore();
  });

  it('should not show or post replies while Office Editor is in preview mode', async () => {
    const annotation = createAnnotation('42');
    const { container, queryByTestId } = renderReplyArea(annotation, {}, { officeEditor: { editMode: 'preview' } });

    expect(queryByTestId('note-textarea')).not.toBeInTheDocument();
    expect(container.querySelector('form')).not.toBeInTheDocument();
    expect(addCommentReplyMock).not.toHaveBeenCalled();
  });

  it('should not post replies when the document is read-only', async () => {
    const annotation = createAnnotation('42');
    const { container } = renderReplyArea(annotation, {}, { viewer: { isReadOnly: true } });

    expect(container.querySelector('form')).not.toBeInTheDocument();
    expect(addCommentReplyMock).not.toHaveBeenCalled();
  });

  it('should not post reply when reply text is empty', async () => {
    mentionsManager.getFormattedTextFromDeltas.mockReturnValue('   ');
    const annotation = createAnnotation('42');
    const { container } = renderReplyArea(annotation);

    fireEvent.submit(container.querySelector('form'));

    await waitFor(() => {
      expect(addCommentReplyMock).not.toHaveBeenCalled();
    });
  });
});
