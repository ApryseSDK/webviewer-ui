import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useDispatch, useSelector } from 'react-redux';
import useCore from 'hooks/useCore';
import FocusStackManager from 'helpers/focusStackManager';
import { getAnnotationPopupPositionBasedOn } from 'helpers/getPopupPosition';
import AnnotationPopupContainer from './AnnotationPopupContainer';
import DataElements from 'constants/dataElement';
import initialState from 'src/redux/initialState';

jest.mock('react-redux', () => ({
  useDispatch: jest.fn(),
  useSelector: jest.fn(),
}));

jest.mock('hooks/useCore');

jest.mock('helpers/getPopupPosition', () => ({
  getAnnotationPopupPositionBasedOn: jest.fn(() => ({ left: 0, top: 0 })),
}));

jest.mock('./AnnotationPopup', () => {
  function MockAnnotationPopup({ buttons, popupRef, position, isVisible }) {
    const clearSignatureButton = buttons.find(({ dataElement }) => dataElement === 'annotationClearSignatureButton');
    const styleButton = buttons.find(({ dataElement }) => dataElement === 'annotationStyleEditButton');
    return (
      <div ref={popupRef} data-testid="popup" data-left={position.left} data-top={position.top} data-visible={String(isVisible)}>
        <button onClick={clearSignatureButton?.onClick}>Clear signature</button>
        {styleButton && <button onClick={styleButton.onClick}>Style</button>}
      </div>
    );
  }

  return MockAnnotationPopup;
});

describe('AnnotationPopupContainer', () => {
  const dispatch = jest.fn();
  const annotationManager = {
    deselectAnnotation: jest.fn(),
    getFormFieldCreationManager: jest.fn(() => ({
      isInFormFieldCreationMode: () => false,
    })),
  };
  const signatureWidget = Object.create(window.Core.Annotations.SignatureWidgetAnnotation.prototype);
  const associatedSignature = Object.create(window.Core.Annotations.FreeHandAnnotation.prototype);

  beforeEach(() => {
    jest.clearAllMocks();

    useDispatch.mockReturnValue(dispatch);
    useSelector
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
      .mockReturnValue(false);
    useCore.mockReturnValue({
      core: {
        canModifyContents: () => false,
        getAnnotationManager: () => annotationManager,
        getContentEditManager: () => ({ isInContentEditMode: () => false }),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        getAnnotationsList: () => [signatureWidget],
        getDisplayModeObject: () => ({ getVisiblePages: () => [1] }),
        getFormFieldCreationManager: annotationManager.getFormFieldCreationManager,
        getNumberOfGroups: () => 0,
        getSelectedAnnotations: () => [],
        getTotalPages: () => 1,
        isAnnotationRedactable: () => false,
        isAnnotationSelected: () => false,
        isContinuousDisplayMode: () => true,
      },
    });

    signatureWidget.PageNumber = 1;
    signatureWidget.ToolName = '';
    signatureWidget.Measure = false;
    Object.defineProperty(signatureWidget, 'fieldFlags', {
      configurable: true,
      value: { get: () => false },
    });
    signatureWidget.isContentEditPlaceholder = () => false;
    signatureWidget.isSignedByAppearance = () => true;
    signatureWidget.clearSignature = jest.fn();
    signatureWidget.getInnerElement = () => ({ dataset: { element: 'signature-widget-1' } });
    signatureWidget.getAssociatedSignatureAnnotation = () => null;

    associatedSignature.PageNumber = 1;
    associatedSignature.ToolName = '';
    associatedSignature.Measure = false;
    associatedSignature.Subject = 'Signature';
    associatedSignature.isContentEditPlaceholder = () => false;

    FocusStackManager.clear();
  });

  afterEach(() => {
    FocusStackManager.clear();
  });

  const setupTest = (widgetThatOpenedPopupRef = { current: null }, focusedAnnotation = signatureWidget) => {
    const closePopup = jest.fn();

    const renderComponent = render(
      <AnnotationPopupContainer
        focusedAnnotation={focusedAnnotation}
        canModify
        focusedAnnotationStyle={null}
        isDatePickerOpen={false}
        setDatePickerOpen={jest.fn()}
        isDatePickerMount={false}
        setDatePickerMount={jest.fn()}
        hasAssociatedLink={false}
        includesFormFieldAnnotation={false}
        closePopup={closePopup}
        widgetThatOpenedPopupRef={widgetThatOpenedPopupRef}
      />
    );

    return { ...renderComponent, closePopup };
  };

  it('clears the focus stack when an appearance signature is cleared', () => {
    const { closePopup } = setupTest();

    userEvent.click(screen.getByRole('button', { name: 'Clear signature' }));

    expect(signatureWidget.clearSignature).toHaveBeenCalledWith(annotationManager);
    expect(FocusStackManager.getStack()).toEqual(['signature-widget-1']);
    expect(closePopup).toHaveBeenCalledTimes(1);
  });

  it('clears the focus stack when an appearance signature is deleted with the keyboard', () => {
    const { closePopup } = setupTest({ current: signatureWidget });

    fireEvent.keyDown(screen.getByRole('button', { name: 'Clear signature' }), { key: 'Delete' });

    expect(signatureWidget.clearSignature).toHaveBeenCalledWith(annotationManager);
    expect(FocusStackManager.getStack()).toEqual(['signature-widget-1']);
    expect(closePopup).toHaveBeenCalledTimes(1);
  });

  it('restores focus to the signature widget when the popup closes with Escape', () => {
    const { closePopup } = setupTest();

    fireEvent.keyDown(screen.getByRole('button', { name: 'Clear signature' }), { key: 'Escape' });

    expect(FocusStackManager.getStack()).toEqual(['signature-widget-1']);
    expect(closePopup).toHaveBeenCalledTimes(1);
  });

  it('restores focus to the signature widget when an annotation-mode signature popup closes with Escape', () => {
    signatureWidget.getAssociatedSignatureAnnotation = () => associatedSignature;
    const { closePopup } = setupTest(undefined, associatedSignature);

    fireEvent.keyDown(screen.getByRole('button', { name: 'Clear signature' }), { key: 'Escape' });

    expect(FocusStackManager.getStack()).toEqual(['signature-widget-1']);
    expect(closePopup).toHaveBeenCalledTimes(1);
  });

});

describe('AnnotationPopupContainer with redux state', () => {
  const ONE_FRAME_MS = 16;
  let state;
  let dispatchedActions;
  // Redux thunks are executed against the test state so assertions can check the plain actions that reach the store
  const dispatch = (action) => (typeof action === 'function' ? action(dispatch, () => state) : dispatchedActions.push(action));
  const annotationManager = {
    getFormFieldCreationManager: () => ({ isInFormFieldCreationMode: () => false }),
  };
  const createAnnotation = (pageNumber = 1) => {
    const annotation = new window.Core.Annotations.RectangleAnnotation();
    annotation.PageNumber = pageNumber;
    return annotation;
  };
  let core;

  const createState = ({ isRightClick = false, flyoutMap = {} } = {}) => ({
    ...initialState,
    viewer: {
      ...initialState.viewer,
      enableRightClickAnnotationPopup: isRightClick,
      openElements: { ...initialState.viewer.openElements, [DataElements.ANNOTATION_POPUP]: true },
      disabledElements: {},
      flyoutMap,
    },
  });

  const getProps = (overrides = {}) => ({
    focusedAnnotation: createAnnotation(),
    canModify: true,
    focusedAnnotationStyle: null,
    isDatePickerOpen: false,
    setDatePickerOpen: jest.fn(),
    isDatePickerMount: false,
    setDatePickerMount: jest.fn(),
    hasAssociatedLink: false,
    includesFormFieldAnnotation: false,
    closePopup: jest.fn(),
    widgetThatOpenedPopupRef: { current: null },
    closePopupForStylePanel: jest.fn(),
    ...overrides,
  });

  const renderContainer = (stateOptions, propOverrides) => {
    state = createState(stateOptions);
    useSelector.mockReset();
    useSelector.mockImplementation((selector) => selector(state));
    const props = getProps(propOverrides);
    const result = render(<AnnotationPopupContainer {...props} />);
    return { ...result, props };
  };

  const rerenderContainer = (rerender, props, overrides) => {
    const nextProps = { ...props, ...overrides };
    rerender(<AnnotationPopupContainer {...nextProps} />);
    return nextProps;
  };

  const getPopup = () => screen.getByTestId('popup');
  const getPosition = () => ({ left: Number(getPopup().dataset.left), top: Number(getPopup().dataset.top) });
  const wasPopupClosedByDispatch = () => dispatchedActions.some(
    (action) => action.type === 'CLOSE_ELEMENT' && action.payload.dataElement === DataElements.ANNOTATION_POPUP,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    dispatchedActions = [];
    useDispatch.mockReturnValue(dispatch);
    getAnnotationPopupPositionBasedOn.mockReset();
    getAnnotationPopupPositionBasedOn.mockReturnValue({ left: 10, top: 20 });

    core = {
      canModifyContents: () => false,
      getAnnotationManager: () => annotationManager,
      getContentEditManager: () => ({ isInContentEditMode: () => false }),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      getAnnotationsList: () => [],
      getDisplayModeObject: () => ({ getVisiblePages: () => [1] }),
      getFormFieldCreationManager: annotationManager.getFormFieldCreationManager,
      getNumberOfGroups: () => 0,
      getSelectedAnnotations: () => [],
      getTotalPages: () => 2,
      isAnnotationRedactable: () => false,
      isAnnotationSelected: () => true,
      isContinuousDisplayMode: () => true,
    };
    useCore.mockReturnValue({ core });
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  describe('closing when clicking outside', () => {
    const clickOutside = () => {
      const outside = document.createElement('div');
      document.body.appendChild(outside);
      fireEvent.mouseDown(outside);
    };

    // Builds nested elements from a list of selectors, e.g. ['div.LinkModal.open', 'button'], and clicks the innermost one
    const clickInside = (...selectors) => {
      let parent = document.body;
      selectors.forEach((selector) => {
        const [tag, ...classes] = selector.replace(/\[data-element="(.+)"\]/, '').split('.');
        const element = document.createElement(tag);
        element.classList.add(...classes.filter(Boolean));
        const dataElement = selector.match(/\[data-element="(.+)"\]/)?.[1];
        if (dataElement) {
          element.setAttribute('data-element', dataElement);
        }
        parent.appendChild(element);
        parent = element;
      });
      fireEvent.mouseDown(parent);
    };

    it('should dispatch closeElement when clicking outside the popup', () => {
      const { props } = renderContainer();

      clickOutside();

      expect(wasPopupClosedByDispatch()).toBe(true);
      expect(props.closePopup).not.toHaveBeenCalled();
    });

    it('should stay open when clicking inside the popup', () => {
      const { props } = renderContainer();

      fireEvent.mouseDown(screen.getByRole('button', { name: 'Clear signature' }));

      expect(wasPopupClosedByDispatch()).toBe(false);
      expect(props.closePopup).not.toHaveBeenCalled();
    });

    it('should close the popup without resetting the focused annotation when toggling the StylePanel', () => {
      const { props } = renderContainer(undefined, { focusedAnnotationStyle: { StrokeColor: { R: 228, G: 66, B: 52, A: 1 } } });

      fireEvent.click(screen.getByRole('button', { name: 'Style' }));

      expect(props.closePopupForStylePanel).toHaveBeenCalledTimes(1);
      expect(props.closePopup).not.toHaveBeenCalled();
    });

    it('should call closePopup instead of dispatching closeElement when right-click popup mode is on', () => {
      const { props } = renderContainer({ isRightClick: true });

      clickOutside();

      expect(props.closePopup).toHaveBeenCalledTimes(1);
      expect(wasPopupClosedByDispatch()).toBe(false);
    });

    const RELATED_UI_ELEMENTS = [
      ['Notes Panel', ['div[data-element="notesPanel"]', 'button']],
      ['Link Modal', ['div.LinkModal.open', 'button']],
      ['Date Picker', ['div[data-element="datePickerContainer"]', 'button']],
      ['Warning Modal', ['div.WarningModal.open', 'div.container', 'button']],
      ['Color Picker', ['div.ColorPickerModal.open', 'button']],
    ];

    it.each(RELATED_UI_ELEMENTS)('should stay open when clicking inside the %s', (_name, selectors) => {
      const { props } = renderContainer();

      clickInside(...selectors);

      expect(wasPopupClosedByDispatch()).toBe(false);
      expect(props.closePopup).not.toHaveBeenCalled();
    });

    it('should stay open when clicking inside the Style Panel flyout', () => {
      const flyoutMap = {
        styleFlyout: { dataElement: 'customStyleFlyout', items: [{ render: 'stylePanel' }] },
      };
      const { props } = renderContainer({ flyoutMap });

      clickInside('div[data-element="customStyleFlyout"]', 'button');

      expect(wasPopupClosedByDispatch()).toBe(false);
      expect(props.closePopup).not.toHaveBeenCalled();
    });

    it.each(RELATED_UI_ELEMENTS)('should stay open in right-click popup mode when clicking inside the %s', (_name, selectors) => {
      const { props } = renderContainer({ isRightClick: true });

      clickInside(...selectors);

      expect(props.closePopup).not.toHaveBeenCalled();
      expect(wasPopupClosedByDispatch()).toBe(false);
    });
  });

  describe('positioning', () => {
    it('should start hidden at the origin before the first position is calculated', () => {
      renderContainer();

      expect(getPosition()).toEqual({ left: 0, top: 0 });
      expect(getPopup().dataset.visible).toBe('false');
    });

    it('should position the popup next to the focused annotation after a frame', () => {
      const { props } = renderContainer();

      act(() => jest.advanceTimersByTime(ONE_FRAME_MS));

      expect(getPosition()).toEqual({ left: 10, top: 20 });
      expect(getAnnotationPopupPositionBasedOn).toHaveBeenCalledWith(props.focusedAnnotation, expect.anything(), 1);
    });

    it('should reveal the popup only after it has been positioned', () => {
      renderContainer();

      act(() => jest.advanceTimersByTime(ONE_FRAME_MS));
      expect(getPosition()).toEqual({ left: 10, top: 20 });
      expect(getPopup().dataset.visible).toBe('false');

      act(() => jest.advanceTimersByTime(ONE_FRAME_MS));
      expect(getPopup().dataset.visible).toBe('true');
    });

    it('should keep the popup hidden in right-click mode when the focused annotation is not selected', () => {
      core.isAnnotationSelected = () => false;
      renderContainer({ isRightClick: true });

      act(() => jest.advanceTimersByTime(ONE_FRAME_MS * 2));

      expect(getPopup().dataset.visible).toBe('false');
    });

    it('should recalculate when the date picker mounts', () => {
      const { rerender, props } = renderContainer();
      act(() => jest.advanceTimersByTime(ONE_FRAME_MS * 2));
      getAnnotationPopupPositionBasedOn.mockClear();

      rerenderContainer(rerender, props, { isDatePickerMount: true });
      act(() => jest.advanceTimersByTime(ONE_FRAME_MS));

      expect(getAnnotationPopupPositionBasedOn).toHaveBeenCalledTimes(1);
    });

    it('should not recalculate on unrelated re-renders', () => {
      const { rerender, props } = renderContainer();
      act(() => jest.advanceTimersByTime(ONE_FRAME_MS * 2));
      getAnnotationPopupPositionBasedOn.mockClear();

      rerenderContainer(rerender, props, { hasAssociatedLink: true });
      act(() => jest.advanceTimersByTime(ONE_FRAME_MS * 2));

      expect(getAnnotationPopupPositionBasedOn).not.toHaveBeenCalled();
    });

    it('should not flicker at a stale position when the popup closes and reopens on scroll', () => {
      const annotation = createAnnotation();
      const { rerender, props } = renderContainer(undefined, { focusedAnnotation: annotation });
      act(() => jest.advanceTimersByTime(ONE_FRAME_MS * 2));
      expect(getPopup().dataset.visible).toBe('true');
      getAnnotationPopupPositionBasedOn.mockReturnValue({ left: 70, top: 80 });

      const closedProps = rerenderContainer(rerender, props, { focusedAnnotation: null });
      expect(screen.queryByTestId('popup')).not.toBeInTheDocument();

      rerenderContainer(rerender, closedProps, { focusedAnnotation: annotation });
      expect(getPopup().dataset.visible).toBe('false');

      act(() => jest.advanceTimersByTime(ONE_FRAME_MS));
      expect(getPosition()).toEqual({ left: 70, top: 80 });
      expect(getPopup().dataset.visible).toBe('false');

      act(() => jest.advanceTimersByTime(ONE_FRAME_MS));
      expect(getPopup().dataset.visible).toBe('true');
    });
  });
});
