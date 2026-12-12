import React from 'react';
import { render, act } from '@testing-library/react';
import InlineCommentingPopupContainer from './InlineCommentingPopupContainer';
import useOnClickOutside from 'hooks/useOnClickOutside';
import actions from 'actions';
import DataElements from 'constants/dataElement';
import { useDispatch, useSelector } from 'react-redux';
import getSpreadsheetCommentPopupPosition from 'helpers/spreadsheetEditor/getSpreadsheetCommentPopupPosition';
import InstanceIdContext from 'src/context/InstanceIdContext';

jest.mock('hooks/useOnClickOutside', () => jest.fn());

jest.mock('hooks/useCore', () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock('./InlineCommentingPopup', () => jest.fn(() => null));

jest.mock('./InlineCommentingOfficeEditorPopupContainer', () => jest.fn(() => null));

jest.mock('./InlineCommentingSpreadsheetEditorPopupContainer', () => jest.fn(() => null));

jest.mock('constants/map', () => ({
  annotationMapKeys: {
    OFFICE_EDITOR_COMMENT: 'officeEditorComment',
    TRACKED_CHANGE: 'trackedChange',
    SPREADSHEET_EDITOR_COMMENT: 'spreadsheetEditorComment',
  },
  mapAnnotationToKey: jest.fn(),
}));

jest.mock('helpers/spreadsheetEditor/getSpreadsheetCommentPopupPosition', () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock('actions', () => ({
  closeElement: jest.fn((element) => ({ type: 'CLOSE_ELEMENT', payload: element })),
}));

jest.mock('react-redux', () => ({
  useSelector: jest.fn(),
  useDispatch: jest.fn(),
  shallowEqual: jest.fn(),
}));

const createAnnotation = (id = '123', customData = {}) => ({
  Id: id,
  getContents: () => '',
  getCustomData: (key) => customData[key] || '',
});

const renderPopup = (annotation, options) => {
  return render(
    <InlineCommentingPopupContainer
      annotation={annotation}
      closeAndReset={jest.fn()}
      lastAnnotationsUnderMouse={[]}
    />,
    options,
  );
};

describe('InlineCommentingPopupContainer', () => {
  const dispatchMock = jest.fn();
  // Mock selector tuple so we can render without a Redux store; tests only need click-outside behavior.
  const selectorResult = [
    false, // isNotesPanelOpen
    false, // notesInLeftPanel
    false, // isLeftPanelOpen
    '', // activeLeftPanel
    false, // showAnnotationNumbering
    'position', // sortStrategy
    false, // isDocumentReadOnly
    1, // activeDocumentViewerKey
    false, // isOfficeEditorMode
    false, // isSpreadsheetEditorMode
  ];

  beforeEach(() => {
    dispatchMock.mockClear();
    useDispatch.mockReturnValue(dispatchMock);
    useSelector.mockReturnValue(selectorResult);
    require('hooks/useCore').default.mockReturnValue({
      core: {
        canModifyContents: () => true,
        getDocument: () => null,
      },
    });
    useOnClickOutside.mockClear();
    actions.closeElement.mockClear();
    require('constants/map').mapAnnotationToKey.mockImplementation((annotation) => (
      annotation.getCustomData('spreadsheetThreadId') ? 'spreadsheetEditorComment' : null
    ));
    document.body.innerHTML = '';
  });

  it('does not close when clicking note popup flyout items', () => {
    const annotation = createAnnotation('123');
    renderPopup(annotation);

    const flyout = document.createElement('div');
    flyout.setAttribute('data-element', 'notePopupFlyout-123-inlineCommentPopup');
    const flyoutItem = document.createElement('button');
    flyout.appendChild(flyoutItem);
    document.body.appendChild(flyout);

    const handler = useOnClickOutside.mock.calls[0][1];
    handler({ target: flyoutItem });

    expect(dispatchMock).not.toHaveBeenCalled();
    expect(actions.closeElement).not.toHaveBeenCalled();
  });

  it('does not close when clicking note state flyout items', () => {
    const annotation = createAnnotation('456');
    renderPopup(annotation);

    const flyout = document.createElement('div');
    flyout.setAttribute('data-element', 'noteStateFlyout-456-inlineCommentPopup');
    const flyoutItem = document.createElement('button');
    flyout.appendChild(flyoutItem);
    document.body.appendChild(flyout);

    const handler = useOnClickOutside.mock.calls[0][1];
    handler({ target: flyoutItem });

    expect(dispatchMock).not.toHaveBeenCalled();
    expect(actions.closeElement).not.toHaveBeenCalled();
  });

  describe('in the spreadsheet editor', () => {
    const viewerElement = document.createElement('div');
    const sheetCell = document.createElement('div');
    viewerElement.appendChild(sheetCell);

    beforeEach(() => {
      useSelector.mockReturnValue([...selectorResult.slice(0, -1), true]);
      require('hooks/useCore').default.mockReturnValue({
        core: {
          canModifyContents: () => true,
          getDocument: () => null,
          getViewerElement: () => viewerElement,
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
        },
      });
    });

    describe('positioning', () => {
      // The jest.mock at the top of this file replaces the module, so this is the jest.fn mock, not the real component.
      const mockSpreadsheetPopup = require('./InlineCommentingSpreadsheetEditorPopupContainer');
      let core;

      const renderCommentPopup = (options) => renderPopup(createAnnotation('1', { spreadsheetThreadId: 'thread-1' }), options);
      const getLastPopupProps = () => mockSpreadsheetPopup.mock.calls[mockSpreadsheetPopup.mock.calls.length - 1][0];
      // Fires the event and lets the debounced reposition run.
      const fireAndFlush = (fireEvent) => act(() => {
        fireEvent();
        jest.advanceTimersByTime(50);
      });

      beforeEach(() => {
        jest.useFakeTimers();
        core = {
          canModifyContents: () => true,
          getDocument: () => null,
          getViewerElement: () => viewerElement,
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
        };
        require('hooks/useCore').default.mockReturnValue({ core });
        // Attach the ref the container passes down, as the real popup would.
        mockSpreadsheetPopup.mockImplementation(({ popupRef }) => <div ref={popupRef} />);
        getSpreadsheetCommentPopupPosition.mockReset();
        getSpreadsheetCommentPopupPosition.mockReturnValue({ left: 1, top: 1 });
      });

      afterEach(() => {
        mockSpreadsheetPopup.mockImplementation(() => null);
        jest.useRealTimers();
      });

      it('should pass the position anchored to the cell to the popup', () => {
        getSpreadsheetCommentPopupPosition.mockReturnValue({ left: 208, top: 100 });
        renderCommentPopup();

        expect(getLastPopupProps().position).toEqual({ left: 208, top: 100 });
        // No InstanceIdContext provider here, so the id is the context default.
        expect(getSpreadsheetCommentPopupPosition).toHaveBeenCalledWith(core, expect.anything(), expect.any(HTMLElement), null);
        expect(dispatchMock).not.toHaveBeenCalled();
      });

      it('should look up the grid and the scrollbars of its own WebViewer instance, not whichever WebViewer instance is current', () => {
        const spy = jest.spyOn(require('helpers/getRootNode'), 'getSpreadsheetEditorRoot').mockReturnValue(null);
        const wrapper = ({ children }) => <InstanceIdContext.Provider value="viewer-2">{children}</InstanceIdContext.Provider>;
        renderCommentPopup({ wrapper });

        expect(spy).toHaveBeenCalledWith('viewer-2');
        expect(getSpreadsheetCommentPopupPosition).toHaveBeenCalledWith(core, expect.anything(), expect.any(HTMLElement), 'viewer-2');
        spy.mockRestore();
      });

      it('should close the popup when the cell cannot be located, e.g. scrolled out of view', () => {
        getSpreadsheetCommentPopupPosition.mockReturnValue(null);
        renderCommentPopup();

        expect(dispatchMock).toHaveBeenCalledWith(actions.closeElement(DataElements.INLINE_COMMENT_POPUP));
      });

      it('should listen for zoom and sheet changes, and stops listening on unmount', () => {
        const { unmount } = renderCommentPopup();

        const added = core.addEventListener.mock.calls.map(([name]) => name);
        expect(added).toEqual(expect.arrayContaining(['zoomUpdated', 'activeSheetChanged', 'sheetChanged']));

        unmount();
        const removed = core.removeEventListener.mock.calls.map(([name]) => name);
        expect(removed).toEqual(expect.arrayContaining(added));
      });

      it('should stop following pointer drags after unmount', () => {
        const { unmount } = renderCommentPopup();
        unmount();
        getSpreadsheetCommentPopupPosition.mockClear();

        fireAndFlush(() => {
          window.dispatchEvent(new MouseEvent('pointermove', { buttons: 1 }));
          window.dispatchEvent(new MouseEvent('pointerup'));
        });

        expect(getSpreadsheetCommentPopupPosition).not.toHaveBeenCalled();
      });

      it('should reposition on scroll of the sheet', () => {
        const scrollbar = document.createElement('div');
        scrollbar.className = 'leadsheet-scrollbar-y';
        const spy = jest.spyOn(require('helpers/getRootNode'), 'getSpreadsheetEditorRoot')
          .mockReturnValue({ querySelector: (selector) => (selector === '.leadsheet-scrollbar-y' ? scrollbar : null) });
        renderCommentPopup();
        getSpreadsheetCommentPopupPosition.mockClear();

        fireAndFlush(() => scrollbar.dispatchEvent(new Event('scroll')));

        expect(getSpreadsheetCommentPopupPosition).toHaveBeenCalledTimes(1);
        spy.mockRestore();
      });

      it('should not re-render when the cell has not moved', () => {
        getSpreadsheetCommentPopupPosition.mockImplementation(() => ({ left: 1, top: 1 }));
        renderCommentPopup();
        const renderCount = mockSpreadsheetPopup.mock.calls.length;

        fireAndFlush(() => window.dispatchEvent(new MouseEvent('pointerup')));

        expect(getSpreadsheetCommentPopupPosition).toHaveBeenCalled();
        expect(mockSpreadsheetPopup.mock.calls.length).toBe(renderCount);
      });

      it('should follow a row/column resize drag, but not plain pointer movement', () => {
        renderCommentPopup();
        getSpreadsheetCommentPopupPosition.mockClear();

        fireAndFlush(() => window.dispatchEvent(new MouseEvent('pointermove', { buttons: 0 })));
        expect(getSpreadsheetCommentPopupPosition).not.toHaveBeenCalled();

        fireAndFlush(() => window.dispatchEvent(new MouseEvent('pointermove', { buttons: 1 })));
        expect(getSpreadsheetCommentPopupPosition).toHaveBeenCalledTimes(1);

        fireAndFlush(() => window.dispatchEvent(new MouseEvent('pointerup')));
        expect(getSpreadsheetCommentPopupPosition).toHaveBeenCalledTimes(2);
      });

      it('should update the popup when only its height limit changes', () => {
        renderCommentPopup();
        getSpreadsheetCommentPopupPosition.mockReturnValue({ left: 1, top: 1, maxHeight: 300 });

        fireAndFlush(() => window.dispatchEvent(new MouseEvent('pointerup')));

        expect(getLastPopupProps().position).toEqual({ left: 1, top: 1, maxHeight: 300 });
      });

      describe('when the popup changes size', () => {
        const originalResizeObserver = window.ResizeObserver;
        let observer;

        beforeEach(() => {
          window.ResizeObserver = jest.fn((callback) => {
            observer = { callback, observe: jest.fn(), disconnect: jest.fn() };
            return observer;
          });
        });

        afterEach(() => {
          window.ResizeObserver = originalResizeObserver;
        });

        it('should reposition right away, so a growing popup is never painted past the grid', () => {
          renderCommentPopup();
          getSpreadsheetCommentPopupPosition.mockClear();
          getSpreadsheetCommentPopupPosition.mockReturnValue({ left: 1, top: 50 });

          expect(observer.observe).toHaveBeenCalledWith(expect.any(HTMLElement));
          // No timers are advanced: the new position must be applied within the observer callback.
          act(() => observer.callback());

          expect(getSpreadsheetCommentPopupPosition).toHaveBeenCalledTimes(1);
          expect(getLastPopupProps().position).toEqual({ left: 1, top: 50 });
        });

        it('should stop observing on unmount', () => {
          const { unmount } = renderCommentPopup();
          unmount();

          expect(observer.disconnect).toHaveBeenCalled();
        });
      });
    });

    it('should not close when clicking the sheet, since the popup follows the selected cell', () => {
      renderPopup(createAnnotation('1', { spreadsheetThreadId: 'thread-1' }));

      const handler = useOnClickOutside.mock.calls[0][1];
      handler({ target: sheetCell, composedPath: () => [sheetCell, viewerElement] });

      expect(dispatchMock).not.toHaveBeenCalled();
    });

    it('should close when clicking outside both the popup and the sheet', () => {
      renderPopup(createAnnotation('1', { spreadsheetThreadId: 'thread-1' }));

      const handler = useOnClickOutside.mock.calls[0][1];
      handler({ target: document.body, composedPath: () => [document.body] });

      expect(dispatchMock).toHaveBeenCalledWith(actions.closeElement(DataElements.INLINE_COMMENT_POPUP));
    });

    it('should close the popup and return focus to the sheet, keeping the annotation so the cell can reopen it', () => {
      const closeAndReset = jest.fn();
      const mockSpreadsheetPopup = require('./InlineCommentingSpreadsheetEditorPopupContainer');
      mockSpreadsheetPopup.mockClear();
      const gridCanvas = document.createElement('canvas');
      gridCanvas.id = 'leadsheetTableContent';
      const gridTable = document.createElement('table');
      gridTable.tabIndex = -1;
      document.body.append(gridCanvas, gridTable);
      render(
        <InlineCommentingPopupContainer
          annotation={createAnnotation('1', { spreadsheetThreadId: 'thread-1' })}
          closeAndReset={closeAndReset}
          lastAnnotationsUnderMouse={[]}
        />
      );

      mockSpreadsheetPopup.mock.calls[0][0].closeAndReset();

      expect(dispatchMock).toHaveBeenCalledWith(actions.closeElement(DataElements.INLINE_COMMENT_POPUP));
      expect(document.activeElement).toBe(gridTable);
      expect(closeAndReset).not.toHaveBeenCalled();
      document.body.innerHTML = '';
    });
  });

  it('closes when clicking outside protected areas', () => {
    const annotation = createAnnotation('789');
    renderPopup(annotation);

    const handler = useOnClickOutside.mock.calls[0][1];
    handler({ target: document.body });

    expect(dispatchMock).toHaveBeenCalledWith(
      actions.closeElement(DataElements.INLINE_COMMENT_POPUP)
    );
  });

  it('renders the spreadsheet editor popup for spreadsheet comment annotations', () => {
    const mockSpreadsheetPopup = require('./InlineCommentingSpreadsheetEditorPopupContainer');
    mockSpreadsheetPopup.mockClear();
    renderPopup(createAnnotation('1', { spreadsheetThreadId: 'thread-1' }));

    expect(mockSpreadsheetPopup).toHaveBeenCalled();
  });

  it('passes correct context value for spreadsheet editor comments', () => {
    const mockSpreadsheetPopup = require('./InlineCommentingSpreadsheetEditorPopupContainer');
    mockSpreadsheetPopup.mockClear();
    const annotation = createAnnotation('1', { spreadsheetThreadId: 'thread-1' });
    renderPopup(annotation);

    const callArgs = mockSpreadsheetPopup.mock.calls[0][0];
    expect(callArgs.contextValue.isSpreadsheetEditorCommentAnnotation).toBe(true);
    expect(callArgs.contextValue.isOfficeEditorCommentAnnotation).toBe(false);
  });

  it('should render the office editor popup for tracked changes and comments in office editor mode, passing the annotations under the mouse', () => {
    const mockPopup = require('./InlineCommentingPopup');
    const mockOfficePopup = require('./InlineCommentingOfficeEditorPopupContainer');
    const mockSpreadsheetPopup = require('./InlineCommentingSpreadsheetEditorPopupContainer');
    mockPopup.mockClear();
    mockOfficePopup.mockClear();
    mockSpreadsheetPopup.mockClear();
    useSelector.mockReturnValue([...selectorResult.slice(0, 8), true, false]);
    require('constants/map').mapAnnotationToKey.mockImplementation(() => 'trackedChange');
    const annotationsUnderMouse = [createAnnotation('under-mouse')];

    render(
      <InlineCommentingPopupContainer
        annotation={createAnnotation('office-popup')}
        closeAndReset={jest.fn()}
        lastAnnotationsUnderMouse={annotationsUnderMouse}
      />
    );

    expect(mockOfficePopup).toHaveBeenCalled();
    expect(mockOfficePopup.mock.calls[0][0].annotationsUnderMouse).toBe(annotationsUnderMouse);
    expect(mockPopup).not.toHaveBeenCalled();
    expect(mockSpreadsheetPopup).not.toHaveBeenCalled();
  });

  it('renders default inline commenting popup for non-office, non-spreadsheet annotations', () => {
    const mockPopup = require('./InlineCommentingPopup');
    const mockOfficePopup = require('./InlineCommentingOfficeEditorPopupContainer');
    const mockSpreadsheetPopup = require('./InlineCommentingSpreadsheetEditorPopupContainer');

    mockPopup.mockClear();
    mockOfficePopup.mockClear();
    mockSpreadsheetPopup.mockClear();

    const annotation = createAnnotation('default-popup');
    renderPopup(annotation);

    expect(mockPopup).toHaveBeenCalled();
    expect(mockOfficePopup).not.toHaveBeenCalled();
    expect(mockSpreadsheetPopup).not.toHaveBeenCalled();
  });
});
