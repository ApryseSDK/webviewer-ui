import core from 'core';
import { useSelector } from 'react-redux';
import { act, renderHook } from '@testing-library/react-hooks';
import { fireEvent } from '@testing-library/react';
import initialState from 'src/redux/initialState';
import DataElements from 'constants/dataElement';
import FocusStackManager from 'helpers/focusStackManager';
import useOnAnnotationPopupOpen, { SCROLL_REPOSITION_DEBOUNCE_MS } from './useOnAnnotationPopupOpen';

const mockDispatch = jest.fn();

jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useSelector: jest.fn(),
  useDispatch: () => mockDispatch,
}));

const CORE_OVERRIDES = [
  'addEventListener',
  'removeEventListener',
  'isAnnotationSelected',
  'getSelectedAnnotations',
  'canModify',
  'getScrollViewElement',
  'getAnnotationByMouseEvent',
  'deselectAllAnnotations',
  'selectAnnotation',
  'getContentEditManager',
  'getAnnotationsList',
];

describe('useOnAnnotationPopupOpen interactions', () => {
  const originalCore = {};
  let handlers;
  let scrollElement;
  let documentContainer;
  let annotationUnderMouse;
  let dispatchedActions;
  let state;

  const createAnnotation = () => new window.Core.Annotations.RectangleAnnotation();

  const createState = ({ isRightClick = false, isStylePanelOpen = false } = {}) => ({
    ...initialState,
    viewer: {
      ...initialState.viewer,
      enableRightClickAnnotationPopup: isRightClick,
      openElements: {
        ...initialState.viewer.openElements,
        [DataElements.ANNOTATION_POPUP]: false,
        [DataElements.STYLE_PANEL]: isStylePanelOpen,
      },
    },
  });

  // Behaves like the store: thunks run against the test state and open/close actions update it
  const mockDispatchFn = (action) => {
    if (typeof action === 'function') {
      return action(mockDispatchFn, () => state);
    }
    dispatchedActions.push(action);
    if (action.type === 'OPEN_ELEMENT' || action.type === 'CLOSE_ELEMENT') {
      const openElements = { ...state.viewer.openElements, [action.payload.dataElement]: action.type === 'OPEN_ELEMENT' };
      state = { ...state, viewer: { ...state.viewer, openElements } };
    }
  };

  const setupPopupHook = (stateOptions) => {
    state = createState(stateOptions);
    useSelector.mockImplementation((selector) => selector(state));
    return renderHook(() => useOnAnnotationPopupOpen());
  };

  const renderPopupHook = (stateOptions) => setupPopupHook(stateOptions).result;

  // Mirrors the popup being closed externally, e.g. by a click outside, so reopening has an effect
  const closePopupInStore = () => {
    mockDispatchFn({ type: 'CLOSE_ELEMENT', payload: { dataElement: DataElements.ANNOTATION_POPUP } });
    dispatchedActions.length = 0;
  };

  const selectAnnotation = (annotation) => act(() => {
    handlers.annotationSelected([annotation], 'selected');
  });

  const rightClick = (target = documentContainer) => {
    fireEvent.contextMenu(target);
  };

  const isPopupOpen = () => !!state.viewer.openElements[DataElements.ANNOTATION_POPUP];

  const countActions = (type, dataElement) => dispatchedActions.filter(
    (action) => action.type === type && action.payload?.dataElement === dataElement,
  ).length;
  const openCount = () => countActions('OPEN_ELEMENT', DataElements.ANNOTATION_POPUP);
  const closeCount = () => countActions('CLOSE_ELEMENT', DataElements.ANNOTATION_POPUP);

  beforeEach(() => {
    jest.useFakeTimers();
    dispatchedActions = [];
    handlers = {};
    annotationUnderMouse = null;
    mockDispatch.mockImplementation(mockDispatchFn);

    CORE_OVERRIDES.forEach((name) => {
      originalCore[name] = core[name];
    });
    core.addEventListener = (event, handler) => {
      handlers[event] = handler;
    };
    core.removeEventListener = jest.fn();
    core.isAnnotationSelected = () => true;
    core.getSelectedAnnotations = () => [];
    core.canModify = () => true;
    core.getContentEditManager = () => ({ isContentBoxEditorActive: () => false });
    core.getAnnotationByMouseEvent = () => annotationUnderMouse;
    core.deselectAllAnnotations = jest.fn();
    core.selectAnnotation = jest.fn();

    scrollElement = document.createElement('div');
    core.getScrollViewElement = () => scrollElement;

    documentContainer = document.createElement('div');
    documentContainer.className = 'DocumentContainer';
    document.body.appendChild(documentContainer);
  });

  afterEach(() => {
    CORE_OVERRIDES.forEach((name) => {
      core[name] = originalCore[name];
    });
    document.body.innerHTML = '';
    jest.clearAllTimers();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('default popup mode', () => {
    it('should focus the selected annotation and open the popup', () => {
      const annotation = createAnnotation();
      const result = renderPopupHook();

      selectAnnotation(annotation);

      expect(result.current.focusedAnnotation).toBe(annotation);
      expect(openCount()).toBeGreaterThan(0);
    });

    it('should close the popup and clear the focused annotation when the annotation is deselected', () => {
      const annotation = createAnnotation();
      const result = renderPopupHook();
      selectAnnotation(annotation);

      act(() => handlers.annotationSelected([annotation], 'deselected'));

      expect(result.current.focusedAnnotation).toBeNull();
      expect(closeCount()).toBe(1);
    });

    it('should keep the popup when a different annotation is deselected', () => {
      const annotation = createAnnotation();
      const result = renderPopupHook();
      selectAnnotation(annotation);

      act(() => handlers.annotationSelected([createAnnotation()], 'deselected'));

      expect(result.current.focusedAnnotation).toBe(annotation);
      expect(closeCount()).toBe(0);
    });

    it('should reopen the popup when the focused annotation is clicked again', () => {
      const annotation = createAnnotation();
      const result = renderPopupHook();
      selectAnnotation(annotation);
      closePopupInStore();
      annotationUnderMouse = annotation;

      act(() => handlers.mouseLeftUp({}));

      expect(result.current.focusedAnnotation).toBe(annotation);
      expect(openCount()).toBe(1);
    });

    it('should not focus, select or close anything when right-clicking an annotation while the right-click popup is not enabled', () => {
      const result = renderPopupHook();
      annotationUnderMouse = createAnnotation();

      rightClick();

      expect(result.current.focusedAnnotation).toBeNull();
      expect(core.selectAnnotation).not.toHaveBeenCalled();
      expect(closeCount()).toBe(0);
    });

    it('should reopen the popup when the focused annotation is modified', () => {
      const annotation = createAnnotation();
      renderPopupHook();
      selectAnnotation(annotation);
      closePopupInStore();

      act(() => handlers.annotationChanged([annotation], 'modify'));

      expect(openCount()).toBe(1);
    });

    it('should not reopen the popup when the focused annotation is modified after the Style button closed it', () => {
      const annotation = createAnnotation();
      const result = renderPopupHook();
      selectAnnotation(annotation);
      act(() => result.current.closePopupForStylePanel());
      dispatchedActions.length = 0;

      act(() => handlers.annotationChanged([annotation], 'modify'));

      expect(openCount()).toBe(0);
    });

    it('should allow the popup to reopen on modify once it was opened again after the Style button closed it', () => {
      const annotation = createAnnotation();
      const { result, rerender } = setupPopupHook();
      selectAnnotation(annotation);
      act(() => result.current.closePopupForStylePanel());
      // The mocked useSelector does not subscribe to the store, so re-render to let the hook see the popup state change
      rerender();
      annotationUnderMouse = annotation;
      act(() => handlers.mouseLeftUp({}));
      rerender();
      closePopupInStore();

      act(() => handlers.annotationChanged([annotation], 'modify'));

      expect(openCount()).toBe(1);
    });
  });

  describe('right-click popup mode', () => {
    it('should not focus an annotation just because it was selected', () => {
      const result = renderPopupHook({ isRightClick: true });

      selectAnnotation(createAnnotation());

      expect(result.current.focusedAnnotation).toBeNull();
      expect(openCount()).toBe(0);
    });

    it('should select the right-clicked annotation, focus it and open the popup', () => {
      const annotation = createAnnotation();
      core.isAnnotationSelected = () => false;
      const result = renderPopupHook({ isRightClick: true });
      annotationUnderMouse = annotation;

      rightClick();

      expect(core.deselectAllAnnotations).toHaveBeenCalledTimes(1);
      expect(core.selectAnnotation).toHaveBeenCalledWith(annotation, 1);
      expect(result.current.focusedAnnotation).toBe(annotation);
      expect(openCount()).toBeGreaterThan(0);
    });

    it('should keep the existing multi-selection when right-clicking an already selected annotation', () => {
      const annotation = createAnnotation();
      const result = renderPopupHook({ isRightClick: true });
      annotationUnderMouse = annotation;

      rightClick();

      expect(core.deselectAllAnnotations).not.toHaveBeenCalled();
      expect(result.current.focusedAnnotation).toBe(annotation);
    });

    it('should reopen the popup when right-clicking the already focused annotation', () => {
      const annotation = createAnnotation();
      const result = renderPopupHook({ isRightClick: true });
      annotationUnderMouse = annotation;
      rightClick();
      closePopupInStore();

      rightClick();

      expect(result.current.focusedAnnotation).toBe(annotation);
      expect(openCount()).toBe(1);
    });

    it('should close the popup when right-clicking empty space', () => {
      const result = renderPopupHook({ isRightClick: true });
      annotationUnderMouse = createAnnotation();
      rightClick();
      expect(isPopupOpen()).toBe(true);
      annotationUnderMouse = null;

      rightClick();

      expect(result.current.focusedAnnotation).toBeNull();
      expect(isPopupOpen()).toBe(false);
    });

    it('should open the popup again for an annotation right-clicked after right-clicking empty space', () => {
      const annotation = createAnnotation();
      const result = renderPopupHook({ isRightClick: true });
      annotationUnderMouse = createAnnotation();
      rightClick();
      annotationUnderMouse = null;
      rightClick();
      expect(isPopupOpen()).toBe(false);
      annotationUnderMouse = annotation;

      rightClick();

      expect(result.current.focusedAnnotation).toBe(annotation);
      expect(isPopupOpen()).toBe(true);
    });

    it('should retarget the open popup to a different annotation when it is right-clicked', () => {
      const first = createAnnotation();
      const second = createAnnotation();
      core.isAnnotationSelected = () => false;
      const result = renderPopupHook({ isRightClick: true });
      annotationUnderMouse = first;
      rightClick();
      expect(result.current.focusedAnnotation).toBe(first);

      annotationUnderMouse = second;
      rightClick();

      expect(result.current.focusedAnnotation).toBe(second);
      expect(core.selectAnnotation).toHaveBeenLastCalledWith(second, 1);
      expect(isPopupOpen()).toBe(true);
    });

    it('should not reopen the popup on a left click of the focused annotation', () => {
      const annotation = createAnnotation();
      const result = renderPopupHook({ isRightClick: true });
      annotationUnderMouse = annotation;
      rightClick();
      closePopupInStore();

      act(() => handlers.mouseLeftUp({}));

      expect(result.current.focusedAnnotation).toBe(annotation);
      expect(openCount()).toBe(0);
    });
  });

  describe('reopening on scroll', () => {
    it('should reopen the popup once, after the debounce, when the view scrolls', () => {
      const annotation = createAnnotation();
      const result = renderPopupHook();
      selectAnnotation(annotation);
      const flagBeforeScroll = result.current.stylePopupRepositionFlag;
      closePopupInStore();

      scrollElement.dispatchEvent(new Event('scroll'));
      scrollElement.dispatchEvent(new Event('scroll'));
      scrollElement.dispatchEvent(new Event('scroll'));
      expect(openCount()).toBe(0);
      act(() => jest.advanceTimersByTime(SCROLL_REPOSITION_DEBOUNCE_MS));

      expect(result.current.stylePopupRepositionFlag).toBe(!flagBeforeScroll);
      expect(result.current.focusedAnnotation).toBe(annotation);
      expect(openCount()).toBe(1);
    });

    it('should not reopen the popup when the view scrolls after the Style button closed it', () => {
      const annotation = createAnnotation();
      const result = renderPopupHook();
      selectAnnotation(annotation);
      act(() => result.current.closePopupForStylePanel());
      dispatchedActions.length = 0;

      scrollElement.dispatchEvent(new Event('scroll'));
      act(() => jest.advanceTimersByTime(SCROLL_REPOSITION_DEBOUNCE_MS));

      expect(openCount()).toBe(0);
    });

    it('should reopen the popup on scroll when it was shown while a docked style panel is already open', () => {
      const annotation = createAnnotation();
      renderPopupHook({ isStylePanelOpen: true });
      selectAnnotation(annotation);
      closePopupInStore();

      scrollElement.dispatchEvent(new Event('scroll'));
      act(() => jest.advanceTimersByTime(SCROLL_REPOSITION_DEBOUNCE_MS));

      expect(openCount()).toBe(1);
    });

    it('should not open a popup on scroll when nothing is focused', () => {
      renderPopupHook();

      scrollElement.dispatchEvent(new Event('scroll'));
      act(() => jest.advanceTimersByTime(SCROLL_REPOSITION_DEBOUNCE_MS));

      expect(openCount()).toBe(0);
    });

    describe('unmounting', () => {
      let errorSpy;

      beforeEach(() => {
        // React logs an error when a state update is attempted on an unmounted component
        errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      });

      afterEach(() => {
        errorSpy.mockRestore();
      });

      it('should not update state when the component unmounts while a scroll is still being debounced', () => {
        const { unmount } = setupPopupHook();
        scrollElement.dispatchEvent(new Event('scroll'));

        unmount();
        act(() => jest.advanceTimersByTime(SCROLL_REPOSITION_DEBOUNCE_MS));

        expect(errorSpy).not.toHaveBeenCalled();
      });

      it('should not update state when the view scrolls after unmount', () => {
        const { unmount } = setupPopupHook();
        unmount();

        scrollElement.dispatchEvent(new Event('scroll'));
        act(() => jest.advanceTimersByTime(SCROLL_REPOSITION_DEBOUNCE_MS));

        expect(errorSpy).not.toHaveBeenCalled();
      });
    });
  });

  describe('signature focus handling', () => {
    const { Annotations } = window.Core;
    let pushSpy;

    const createSignatureWidget = ({ associated = null, signedByAppearance = false, element = 'signature-widget' } = {}) => {
      const widget = Object.create(Annotations.SignatureWidgetAnnotation.prototype);
      widget.getAssociatedSignatureAnnotation = () => associated;
      widget.isSignedByAppearance = () => signedByAppearance;
      widget.getInnerElement = () => ({ dataset: { element } });
      return widget;
    };

    const createAssociatedSignature = () => {
      const signature = Object.create(Annotations.FreeHandAnnotation.prototype);
      signature.Subject = 'Signature';
      return signature;
    };

    // Create popup with one disabled button and one enabled button
    // Return the enabled button so we can check if it was focused
    const createAnnotationPopup = () => {
      const popup = document.createElement('div');
      popup.setAttribute('data-element', DataElements.ANNOTATION_POPUP);

      const enabledButton = document.createElement('button');
      const disabledButton = document.createElement('button');
      disabledButton.disabled = true;

      popup.append(disabledButton, enabledButton); // Disabled button first to ensure that the enabled button is focused, not the first button in the DOM
      document.body.appendChild(popup);
      return { enabledButton };
    };

    beforeEach(() => {
      pushSpy = jest.spyOn(FocusStackManager, 'push').mockImplementation(() => {});
      core.getAnnotationsList = () => [];
    });

    afterEach(() => {
      pushSpy.mockRestore();
      const popup = document.querySelector(`[data-element="${DataElements.ANNOTATION_POPUP}"]`);
      if (popup) {
        popup.remove();
      }
    });

    it('should push the widget element on the focus stack and focus the first enabled popup button for a signed widget', () => {
      const { enabledButton } = createAnnotationPopup();
      const widget = createSignatureWidget({ associated: createAssociatedSignature(), element: 'signed-widget' });
      renderPopupHook();

      selectAnnotation(widget);

      expect(pushSpy).toHaveBeenCalledWith('signed-widget');
      expect(document.activeElement).toBe(enabledButton);
    });

    it('should treat a widget signed by appearance as signed', () => {
      createAnnotationPopup();
      const widget = createSignatureWidget({ signedByAppearance: true, element: 'appearance-widget' });
      renderPopupHook();

      selectAnnotation(widget);

      expect(pushSpy).toHaveBeenCalledWith('appearance-widget');
    });

    it('should not move focus for an unsigned signature widget', () => {
      const { enabledButton } = createAnnotationPopup();
      const widget = createSignatureWidget();
      renderPopupHook();

      selectAnnotation(widget);

      expect(pushSpy).not.toHaveBeenCalled();
      expect(document.activeElement).not.toBe(enabledButton);
    });

    it('should focus the widget associated with a selected signature annotation', () => {
      const { enabledButton } = createAnnotationPopup();
      const signature = createAssociatedSignature();
      const otherWidget = createSignatureWidget({ element: 'other-widget' });
      const widget = createSignatureWidget({ associated: signature, element: 'associated-widget' });
      core.getAnnotationsList = () => [otherWidget, widget];
      renderPopupHook();

      selectAnnotation(signature);

      expect(pushSpy).toHaveBeenCalledTimes(1);
      expect(pushSpy).toHaveBeenCalledWith('associated-widget');
      expect(document.activeElement).toBe(enabledButton);
    });

    it('should still focus the popup button without pushing when a signature annotation has no associated widget', () => {
      const { enabledButton } = createAnnotationPopup();
      renderPopupHook();

      selectAnnotation(createAssociatedSignature());

      expect(pushSpy).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(enabledButton);
    });

    it('should not push for a Subject-less free hand annotation', () => {
      const { enabledButton } = createAnnotationPopup();
      renderPopupHook();

      selectAnnotation(new Annotations.FreeHandAnnotation());

      expect(pushSpy).not.toHaveBeenCalled();
      expect(document.activeElement).not.toBe(enabledButton);
    });

    it('should focus the popup button once the popup renders after selection', async () => {
      const widget = createSignatureWidget({ signedByAppearance: true });
      renderPopupHook();

      selectAnnotation(widget);
      const { enabledButton } = createAnnotationPopup();

      // Flush the MutationObserver microtask (fake timers are active, so waitFor polling would not advance)
      await act(async () => {});

      expect(document.activeElement).toBe(enabledButton);
    });
  });
});
