import React from 'react';
import { render } from '@testing-library/react';
import InlineCommentingSpreadsheetEditorPopupContainer from './InlineCommentingSpreadsheetEditorPopupContainer';
import InlineCommentingPopup from './InlineCommentingPopup';

jest.mock('./InlineCommentingPopup', () => jest.fn(() => null));

describe('InlineCommentingSpreadsheetEditorPopupContainer', () => {
  const baseProps = {
    isMobile: false,
    isUndraggable: false,
    isNotesPanelClosed: false,
    popupRef: { current: null },
    position: { top: 0, left: 0 },
    closeAndReset: jest.fn(),
    contextValue: {},
    commentingAnnotation: { Id: 'sse-annot-1' },
    annotationForAttachment: undefined,
    addAttachments: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders InlineCommentingPopup with the spreadsheet specific containerClassName', () => {
    render(<InlineCommentingSpreadsheetEditorPopupContainer {...baseProps} />);

    expect(InlineCommentingPopup).toHaveBeenCalledWith(
      expect.objectContaining({
        commentingAnnotation: baseProps.commentingAnnotation,
        containerClassName: 'InlineCommentingSpreadsheetEditorPopup',
      }),
      expect.anything(),
    );
  });

  it('forwards all required popup props to InlineCommentingPopup', () => {
    render(<InlineCommentingSpreadsheetEditorPopupContainer {...baseProps} />);

    const callArgs = InlineCommentingPopup.mock.calls[0][0];
    expect(callArgs.isMobile).toBe(baseProps.isMobile);
    expect(callArgs.isNotesPanelClosed).toBe(baseProps.isNotesPanelClosed);
    expect(callArgs.popupRef).toBe(baseProps.popupRef);
    expect(callArgs.closeAndReset).toBe(baseProps.closeAndReset);
    expect(callArgs.contextValue).toBe(baseProps.contextValue);
  });

  it('should apply the computed position so the popup sits next to its cell', () => {
    const position = { top: 240, left: 12 };
    render(<InlineCommentingSpreadsheetEditorPopupContainer {...baseProps} position={position} />);

    expect(InlineCommentingPopup.mock.calls[0][0].position).toBe(position);
  });

  it('should pass a position without a height limit through unchanged, including no position at all', () => {
    render(<InlineCommentingSpreadsheetEditorPopupContainer {...baseProps} position={null} />);

    expect(InlineCommentingPopup.mock.calls[0][0].position).toBeNull();
  });

  it('should never be draggable, since a drag offset would be added on top of the position that follows the cell', () => {
    render(<InlineCommentingSpreadsheetEditorPopupContainer {...baseProps} isUndraggable={false} />);

    expect(InlineCommentingPopup.mock.calls[0][0].isUndraggable).toBe(true);
  });

  it('should pass the height limit as the variable the stylesheet reads, since the css prop cannot override its max-height', () => {
    render(<InlineCommentingSpreadsheetEditorPopupContainer {...baseProps} position={{ top: 240, left: 12, maxHeight: 300 }} />);

    expect(InlineCommentingPopup.mock.calls[0][0].position).toEqual({
      top: 240,
      left: 12,
      '--spreadsheet-comment-popup-max-height': '300px',
    });
  });
});
