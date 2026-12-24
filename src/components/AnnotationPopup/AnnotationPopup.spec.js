import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BasicHorizontal, IsReadOnlyMode } from './AnnotationPopup.stories';
import AnnotationPopup from './AnnotationPopup';
import { getShadowRootFromNode } from 'helpers/getRootNode';

// Wraps the real implementation so every other test in this file keeps its normal
// (non-web-component) behavior; only the describe block below overrides it.
jest.mock('helpers/getRootNode', () => {
  const actual = jest.requireActual('helpers/getRootNode');
  return {
    ...actual,
    getShadowRootFromNode: jest.fn(actual.getShadowRootFromNode),
  };
});

const TestAnnotationPopup = withProviders(BasicHorizontal);

describe('AnnotationPopup Component', () => {
  it('Should not throw any errors when rendering storybook component', () => {
    expect(() => {
      render(<TestAnnotationPopup />);
    }).not.toThrow();
  });

  it('Should have the focus trapped in the Annotation Popup component', () => {
    render(<TestAnnotationPopup />);

    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBe(4);
    const [button1, button2, button3, button4] = buttons;

    // Initial focus on the first button
    button1.focus();
    expect(button1).toHaveFocus();

    // Press Tab to move focus to button 2
    userEvent.tab();
    expect(button2).toHaveFocus();

    // Press Tab to move focus to button 3
    userEvent.tab();
    expect(button3).toHaveFocus();

    // Press Tab to move focus to button 4
    userEvent.tab();
    expect(button4).toHaveFocus();

    // Press Tab again to move focus back to the first button
    userEvent.tab();
    expect(button1).toHaveFocus();

    // Press Shift+Tab to move focus back to the last button
    userEvent.tab({ shift: true });
    expect(button4).toHaveFocus();
  });
});

const TestReadOnlyAnnotationPopup = withProviders(IsReadOnlyMode);

const AnnotationPopupWithProviders = withProviders(AnnotationPopup);

const createButton = ({ dataElement, label, img = 'icon-header-chat-line', onClick = jest.fn() }) => ({
  key: dataElement,
  dataElement,
  title: label,
  label: '',
  img,
  onClick,
});


describe('AnnotationPopup in read-only mode', () => {
  const mockFileAttachmentAnnotation = new window.Core.Annotations.FileAttachmentAnnotation();
  const fileAttachmentProps = {
    isOpen: true,
    isRightClickMenu: false,
    isVisible: true,
    focusedAnnotation: mockFileAttachmentAnnotation,
    position: { top: 0, left: 0 },
    buttons: [
      createButton({ dataElement: 'annotationCommentButton', label: 'action.comment' }),
      createButton({ dataElement: 'fileAttachmentDownload', label: 'action.fileAttachmentDownload', img: 'icon-download' }),
    ],
  };

  it('Should no throw any error', () => {
    expect(() => {
      render(<TestReadOnlyAnnotationPopup {...fileAttachmentProps} />);
    }).not.toThrow();
  });

  it('Should render the "download button" when annotation is FileAttachmentAnnotation', () => {
    const mockFileAttachmentAnnotation = new window.Core.Annotations.FileAttachmentAnnotation();
    const fileAttachmentProps = {
      isOpen: true,
      isRightClickMenu: false,
      isVisible: true,
      focusedAnnotation: mockFileAttachmentAnnotation,
      position: { top: 0, left: 0 },
      buttons: [
        createButton({ dataElement: 'annotationCommentButton', label: 'action.comment' }),
        createButton({ dataElement: 'fileAttachmentDownload', label: 'action.fileAttachmentDownload', img: 'icon-download' }),
      ],
    };

    render(
      <AnnotationPopupWithProviders {...fileAttachmentProps} />
    );

    screen.getByLabelText('Download attached file');
    screen.getByLabelText('Comment');
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBe(2);
  });

  describe('should only render the "Comment Button"', () => {
    // The following properties are related to canModify in AnnotationPopupContainer
    // showCalibrateButton, showDeleteButton, showEditStyleButton, showGroupButton
    const basicProps = {
      isOpen: true,
      isRightClickMenu: false,
      isVisible: true,
      position: { top: 0, left: 0 },
      buttons: [createButton({ dataElement: 'annotationCommentButton', label: 'action.comment' })],
      isInReadOnlyMode: true
    };

    function createAnnotationProps(annotation) {
      return {
        ...basicProps,
        focusedAnnotation: annotation
      };
    }

    function shouldOnlyRenderCommentButton(annotation) {
      render(
        <AnnotationPopupWithProviders {...createAnnotationProps(annotation)} />
      );

      screen.getByLabelText('Comment');
      const buttons = screen.getAllByRole('button');
      expect(buttons.length).toBe(1);
    }

    it('for FreeTextAnnotation', () => {
      const freeTextAnnotation = new window.Core.Annotations.FreeTextAnnotation();
      shouldOnlyRenderCommentButton(freeTextAnnotation);
    });

    it('for freehand annotations', () => {
      const freeHandAnnotation = new window.Core.Annotations.FreeHandAnnotation();
      shouldOnlyRenderCommentButton(freeHandAnnotation);
    });

    it('for Line Annotation', () => {
      const lineAnnotation = new window.Core.Annotations.LineAnnotation();
      shouldOnlyRenderCommentButton(lineAnnotation);
    });

    it('for EllipseAnnotation', () => {
      const ellipseAnnotation = new window.Core.Annotations.EllipseAnnotation();
      shouldOnlyRenderCommentButton(ellipseAnnotation);
    });

    it('for RedactionAnnotation', () => {
      const redactionAnnotation = new window.Core.Annotations.RedactionAnnotation();
      shouldOnlyRenderCommentButton(redactionAnnotation);
    });

    it('for RectangleAnnotation', () => {
      const rectangleAnnotation = new window.Core.Annotations.RectangleAnnotation();
      shouldOnlyRenderCommentButton(rectangleAnnotation);
    });
  });
});

describe('AnnotationPopup form field button', () => {
  const AnnotationPopupWithProviders = withProviders(AnnotationPopup);

  const baseProps = {
    isOpen: true,
    isRightClickMenu: false,
    isVisible: true,
    focusedAnnotation: {
      ToolName: '',
      isContentEditPlaceholder: () => false,
    },
    position: { top: 0, left: 0 },
    buttons: [],
  };

  it('calls onOpenFormField when the form field edit button is clicked', () => {
    const onOpenFormField = jest.fn();

    render(
      <AnnotationPopupWithProviders
        {...baseProps}
        buttons={[createButton({ dataElement: 'formFieldEditButton', label: 'action.formFieldEdit', img: 'icon-edit-form-field', onClick: onOpenFormField })]}
      />
    );

    userEvent.click(screen.getByRole('button', { name: /edit form field/i }));
    expect(onOpenFormField).toHaveBeenCalledTimes(1);
  });

  it('calls onClearAppearanceSignature when the clear signature button is clicked', () => {
    const onClearAppearanceSignature = jest.fn();

    render(
      <AnnotationPopupWithProviders
        {...baseProps}
        buttons={[createButton({ dataElement: 'annotationClearSignatureButton', label: 'action.clearSignature', img: 'icon-delete-line', onClick: onClearAppearanceSignature })]}
      />
    );

    userEvent.click(screen.getByRole('button', { name: /clear signature/i }));
    expect(onClearAppearanceSignature).toHaveBeenCalledTimes(1);
  });
});

describe('AnnotationPopup focus lock in web component mode without an explicit popupRef', () => {
  let originalIsWebComponent;

  beforeEach(() => {
    originalIsWebComponent = window.isApryseWebViewerWebComponent;
    window.isApryseWebViewerWebComponent = true;
  });

  afterEach(() => {
    window.isApryseWebViewerWebComponent = originalIsWebComponent;
    getShadowRootFromNode.mockImplementation(jest.requireActual('helpers/getRootNode').getShadowRootFromNode);
  });

  it('Should keep focus inside the popup in web component mode when no popupRef is passed', () => {
    // The popup's own fallback DOM node (used when no popupRef is passed) and
    // document.activeElement must resolve to the SAME shadow root for the popup's
    // instance to be considered active. A real element stands in for that shared shadow
    // root (closer to what getShadowRootFromNode actually returns than a plain object), so
    // only an undefined/null node (the regression, where popupRoot was read from the unset
    // popupRef instead of the fallback ref) fails to resolve to it.
    const sharedShadowRoot = document.createElement('div');
    getShadowRootFromNode.mockImplementation((node) => (node ? sharedShadowRoot : null));

    const outsideButton = document.createElement('button');
    outsideButton.textContent = 'outside';
    document.body.appendChild(outsideButton);

    try {
      const { container, rerender } = render(<TestAnnotationPopup />);
      // On the very first render, the fallback popupRef hasn't attached to the DOM yet, so
      // popupRoot/isInstanceActive are computed from a stale (not-yet-mounted) ref regardless
      // of the fix. Force a re-render, as any later prop/state change would in the real app, so
      // the component recomputes with the now-attached ref.
      rerender(<TestAnnotationPopup />);

      // Scoped to the popup's own container so outsideButton (a sibling in document.body,
      // also picked up by an unscoped screen query) doesn't shift these indices. Using the
      // first/last buttons (rather than a fixed-length destructure) doesn't depend on there
      // being exactly four of them.
      const buttons = within(container).getAllByRole('button');
      const firstButton = buttons[0];
      const lastButton = buttons.at(-1);

      lastButton.focus();
      userEvent.tab();

      // If the popup's instance were wrongly considered inactive, the focus trap would
      // no-op and native tab order would move focus to outsideButton instead of wrapping.
      expect(firstButton).toHaveFocus();
      expect(outsideButton).not.toHaveFocus();
    } finally {
      outsideButton.remove();
    }
  });
});

describe('AnnotationPopup custom popup items', () => {
  const baseProps = {
    isOpen: true,
    isRightClickMenu: false,
    isVisible: true,
    focusedAnnotation: {
      ToolName: '',
      isContentEditPlaceholder: () => false,
    },
    position: { top: 0, left: 0 },
    buttons: [{
      key: 'comment',
      dataElement: 'annotationCommentButton',
      img: 'icon-header-chat-line',
      onClick: jest.fn(),
      label: '',
      title: 'action.comment',
    }],
  };

  beforeEach(() => {
    // CustomizablePopup logs a dev-only error for each built-in child missing from the popup state
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    console.error.mockRestore();
  });

  const renderWithPopupItems = (items, props = {}) => {
    const label = props.isRightClickMenu ? 'action.comment' : '';
    const title = props.isRightClickMenu ? '' : 'action.comment';
    props = { buttons: [{ ...baseProps.buttons[0], label, title }], ...props };
    const Component = withProviders(AnnotationPopup, {
      viewer: { modularPopups: { annotationPopup: items } },
    });
    return render(<Component {...baseProps} {...props} />);
  };

  it('should render a custom actionButton from popup state that matches no built-in button', () => {
    const onClick = jest.fn();
    renderWithPopupItems([
      { dataElement: 'annotationCommentButton' },
      { type: 'actionButton', dataElement: 'myCustomButton', title: 'My custom action', img: 'icon-delete-line', onClick },
    ]);

    userEvent.click(screen.getByRole('button', { name: 'My custom action' }));

    expect(screen.getByRole('button', { name: 'Comment' })).toBeInTheDocument();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('should not render a built-in button that is absent from popup state', () => {
    renderWithPopupItems([
      { type: 'actionButton', dataElement: 'myCustomButton', title: 'My custom action', img: 'icon-delete-line' },
    ]);

    expect(screen.getByRole('button', { name: 'My custom action' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Comment' })).not.toBeInTheDocument();
  });

  it('should render popup state items in the configured order', () => {
    renderWithPopupItems([
      { type: 'actionButton', dataElement: 'firstCustom', title: 'First custom', img: 'icon-delete-line' },
      { dataElement: 'annotationCommentButton' },
      { type: 'actionButton', dataElement: 'lastCustom', title: 'Last custom', img: 'icon-delete-line' },
    ]);

    const names = screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'));

    expect(names).toEqual(['First custom', 'Comment', 'Last custom']);
  });

  it('should render a built-in button as a vertical menu label for right-click popups', () => {
    renderWithPopupItems([{ dataElement: 'annotationCommentButton' }], { isRightClickMenu: true });

    expect(screen.getByText('Comment')).toBeInTheDocument();
  });

  it('should render a built-in button as an icon without a text label for horizontal popups', () => {
    renderWithPopupItems([{ dataElement: 'annotationCommentButton' }]);

    expect(screen.getByRole('button', { name: 'Comment' })).toBeInTheDocument();
    expect(screen.queryByText('Comment')).not.toBeInTheDocument();
  });
});
