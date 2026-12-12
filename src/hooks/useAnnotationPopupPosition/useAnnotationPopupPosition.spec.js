import { renderHook, act } from '@testing-library/react-hooks';
import useCore from 'hooks/useCore';
import { getAnnotationPopupPositionBasedOn } from 'helpers/getPopupPosition';
import useAnnotationPopupPosition from './useAnnotationPopupPosition';

jest.mock('hooks/useCore');
jest.mock('helpers/getPopupPosition', () => ({
  getAnnotationPopupPositionBasedOn: jest.fn(),
}));

const ONE_FRAME_MS = 16;

describe('useAnnotationPopupPosition', () => {
  let core;
  let baseProps;

  const renderPositionHook = (overrides) => {
    baseProps = { ...baseProps, ...overrides };
    return renderHook((props) => useAnnotationPopupPosition(props), { initialProps: baseProps });
  };

  beforeEach(() => {
    jest.useFakeTimers();
    getAnnotationPopupPositionBasedOn.mockReset();
    getAnnotationPopupPositionBasedOn.mockReturnValue({ left: 10, top: 20 });

    core = {
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      getDisplayModeObject: () => ({ getVisiblePages: () => [1] }),
      getSelectedAnnotations: () => [],
      getTotalPages: () => 2,
      isContinuousDisplayMode: () => true,
    };
    useCore.mockReturnValue({ core });

    baseProps = {
      focusedAnnotation: { PageNumber: 1 },
      popupRef: { current: document.createElement('div') },
      activeDocumentViewerKey: 1,
      isNotesPanelDisabled: false,
      isDatePickerMount: false,
      canModify: true,
    };
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should start at the origin before the first position is calculated', () => {
    const { result } = renderPositionHook();

    expect(result.current.position).toEqual({ left: 0, top: 0 });
  });

  it('should position next to the focused annotation after a frame', () => {
    const { result } = renderPositionHook();

    act(() => jest.advanceTimersByTime(ONE_FRAME_MS));

    expect(result.current.position).toEqual({ left: 10, top: 20 });
    expect(getAnnotationPopupPositionBasedOn).toHaveBeenCalledWith(baseProps.focusedAnnotation, baseProps.popupRef, 1);
  });

  it('should reposition when the focused annotation changes', () => {
    const { result, rerender } = renderPositionHook();
    act(() => jest.advanceTimersByTime(ONE_FRAME_MS));
    getAnnotationPopupPositionBasedOn.mockReturnValue({ left: 30, top: 40 });

    const nextAnnotation = { PageNumber: 1 };
    rerender({ ...baseProps, focusedAnnotation: nextAnnotation });
    act(() => jest.advanceTimersByTime(ONE_FRAME_MS));

    expect(getAnnotationPopupPositionBasedOn.mock.calls.pop()[0]).toBe(nextAnnotation);
    expect(result.current.position).toEqual({ left: 30, top: 40 });
  });

  it('should reposition when canModify changes', () => {
    const { rerender } = renderPositionHook();
    act(() => jest.advanceTimersByTime(ONE_FRAME_MS));
    getAnnotationPopupPositionBasedOn.mockClear();

    rerender({ ...baseProps, canModify: false });
    act(() => jest.advanceTimersByTime(ONE_FRAME_MS));

    expect(getAnnotationPopupPositionBasedOn).toHaveBeenCalledTimes(1);
  });

  it('should recalculate once, after a frame, when the window resizes repeatedly', () => {
    const { result } = renderPositionHook();
    act(() => jest.advanceTimersByTime(ONE_FRAME_MS));
    getAnnotationPopupPositionBasedOn.mockClear();
    getAnnotationPopupPositionBasedOn.mockReturnValue({ left: 50, top: 60 });

    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('resize'));
    expect(getAnnotationPopupPositionBasedOn).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(ONE_FRAME_MS));

    expect(getAnnotationPopupPositionBasedOn).toHaveBeenCalledTimes(1);
    expect(result.current.position).toEqual({ left: 50, top: 60 });
  });

  it('should stop listening to window resize on unmount', () => {
    const { unmount } = renderPositionHook();
    unmount();
    getAnnotationPopupPositionBasedOn.mockClear();

    window.dispatchEvent(new Event('resize'));
    jest.advanceTimersByTime(ONE_FRAME_MS);

    expect(getAnnotationPopupPositionBasedOn).not.toHaveBeenCalled();
  });

  it('should not calculate a position when there is no focused annotation and no date picker', () => {
    renderPositionHook({ focusedAnnotation: undefined });
    jest.advanceTimersByTime(ONE_FRAME_MS);

    expect(getAnnotationPopupPositionBasedOn).not.toHaveBeenCalled();
  });

  it('should position against a visible selected annotation when the focused one is not rendered in the current display mode', () => {
    const offscreen = { PageNumber: 2 };
    const visible = { PageNumber: 1 };
    core.isContinuousDisplayMode = () => false;
    core.getSelectedAnnotations = () => [offscreen, visible];
    renderPositionHook({ focusedAnnotation: offscreen });

    act(() => jest.advanceTimersByTime(ONE_FRAME_MS));

    expect(getAnnotationPopupPositionBasedOn.mock.calls[0][0]).toBe(visible);
  });

  describe('FreeText annotation', () => {
    let freeText;

    const getEditorTextChangedCall = () => core.addEventListener.mock.calls.find(([eventName]) => eventName === 'editorTextChanged');

    beforeEach(() => {
      freeText = new window.Core.Annotations.FreeTextAnnotation();
      freeText.PageNumber = 1;
    });

    it('should subscribe to editorTextChanged only for a focused FreeText annotation', () => {
      renderPositionHook();
      expect(getEditorTextChangedCall()).toBeUndefined();

      renderPositionHook({ focusedAnnotation: freeText });
      expect(getEditorTextChangedCall()?.[1]).toEqual(expect.any(Function));
    });

    it('should recalculate once, after a frame, when the text changes repeatedly', () => {
      renderPositionHook({ focusedAnnotation: freeText });
      act(() => jest.advanceTimersByTime(ONE_FRAME_MS));
      getAnnotationPopupPositionBasedOn.mockClear();

      const handler = getEditorTextChangedCall()[1];
      handler();
      handler();
      handler();
      expect(getAnnotationPopupPositionBasedOn).not.toHaveBeenCalled();
      act(() => jest.advanceTimersByTime(ONE_FRAME_MS));

      expect(getAnnotationPopupPositionBasedOn).toHaveBeenCalledTimes(1);
      expect(getAnnotationPopupPositionBasedOn.mock.calls[0][0]).toBe(freeText);
    });

    it('should unsubscribe the same handler and drop a pending reposition on unmount', () => {
      const { unmount } = renderPositionHook({ focusedAnnotation: freeText });
      act(() => jest.advanceTimersByTime(ONE_FRAME_MS));
      getAnnotationPopupPositionBasedOn.mockClear();

      const handler = getEditorTextChangedCall()[1];
      handler();
      unmount();
      jest.advanceTimersByTime(ONE_FRAME_MS);

      expect(core.removeEventListener.mock.calls.some(([eventName, fn]) => eventName === 'editorTextChanged' && fn === handler)).toBe(true);
      expect(getAnnotationPopupPositionBasedOn).not.toHaveBeenCalled();
    });
  });
});
