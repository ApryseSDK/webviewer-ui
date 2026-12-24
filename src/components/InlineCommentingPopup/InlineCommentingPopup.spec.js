import React from 'react';
import { render, fireEvent } from '@testing-library/react';
import InlineCommentingPopup from './InlineCommentingPopup';
import DataElements from 'src/constants/dataElement';

// Note and ReplyAttachmentPicker are already covered by their own specs; mocking them here
// keeps this test focused on InlineCommentingPopup's own draggable ref handling.
jest.mock('components/Note', () => () => null);
jest.mock('components/NotesPanel/ReplyAttachmentPicker', () => () => null);

// Records the props react-draggable was given, without react-draggable's own DOM-manipulation
// logic (which findDOMNode-free jsdom tests don't need here); still renders children so the
// popup's own ref actually attaches to a real DOM node below.
const mockDraggable = jest.fn(({ children }) => children);
jest.mock('react-draggable', () => ({
  __esModule: true,
  default: (props) => mockDraggable(props),
}));

const TestInlineCommentingPopup = withProviders(InlineCommentingPopup);

describe('InlineCommentingPopup', () => {
  it('Should pass Draggable a nodeRef pointing at its own popup DOM node when no popupRef is supplied', () => {
    const { container } = render(
      <TestInlineCommentingPopup
        isMobile={false}
        isUndraggable={false}
        isNotesPanelClosed
        position={{}}
        closeAndReset={() => {}}
        commentingAnnotation={{}}
        contextValue={{}}
        annotationForAttachment=""
        addAttachments={() => {}}
      />
    );

    const popupElement = container.querySelector(`[data-element="${DataElements.INLINE_COMMENT_POPUP}"]`);
    expect(popupElement).not.toBeNull();

    const { nodeRef } = mockDraggable.mock.calls[0][0];
    expect(nodeRef.current).toBe(popupElement);
  });

  describe('keyboard', () => {
    const renderPopup = (closeAndReset) => {
      const { container } = render(
        <TestInlineCommentingPopup
          isMobile={false}
          isUndraggable
          isNotesPanelClosed
          position={{}}
          closeAndReset={closeAndReset}
          commentingAnnotation={{}}
          contextValue={{}}
          annotationForAttachment=""
          addAttachments={() => {}}
        />
      );
      return container.querySelector(`[data-element="${DataElements.INLINE_COMMENT_POPUP}"]`);
    };

    it('should close the popup when Escape is pressed inside it', () => {
      const closeAndReset = jest.fn();
      const popupElement = renderPopup(closeAndReset);

      fireEvent.keyDown(popupElement, { key: 'Escape' });

      expect(closeAndReset).toHaveBeenCalledTimes(1);
    });

    it('should stay open when a key other than Escape is pressed inside it', () => {
      const closeAndReset = jest.fn();
      const popupElement = renderPopup(closeAndReset);

      fireEvent.keyDown(popupElement, { key: 'Enter' });
      fireEvent.keyDown(popupElement, { key: 'Tab' });

      expect(closeAndReset).not.toHaveBeenCalled();
    });
  });
});
