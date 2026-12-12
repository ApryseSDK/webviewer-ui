import { act } from '@testing-library/react-hooks';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import throttle from 'lodash/throttle';
import useResizeObserver from './useResizeObserver';

jest.mock('lodash/throttle', () => jest.fn((fn) => {
  const throttled = (...args) => fn(...args);
  throttled.cancel = jest.fn();
  return throttled;
}));

// Mocking ResizeObserver as it's not available in Jest's JSDOM
global.ResizeObserver = class ResizeObserver {
  constructor(callback) {
    this.callback = callback;
  }
  observe() {
    this.callback([{ borderBoxSize: [{ inlineSize: 100, blockSize: 200 }] }]);
  }
  disconnect() { }
};

describe('useResizeObserver', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('returns correct dimensions after observing', async () => {
    let dimensions;
    function DummyComponent() {
      const [ref, size] = useResizeObserver();
      dimensions = size;
      return <div ref={ref}></div>;
    }

    act(() => {
      render(<DummyComponent />);
    });

    await waitFor(() => {
      expect(dimensions).toEqual({ width: 100, height: 200 });
    });
  });

  it('should cancel the throttled update on unmount', () => {
    function DummyComponent() {
      const [ref] = useResizeObserver();
      return <div ref={ref}></div>;
    }

    let unmount;
    act(() => {
      ({ unmount } = render(<DummyComponent />));
    });

    const throttledUpdateDimensions = throttle.mock.results[throttle.mock.results.length - 1].value;
    unmount();

    expect(throttledUpdateDimensions.cancel).toHaveBeenCalled();
  });

  it('should cancel a pending animation frame on unmount', () => {
    const originalRequestAnimationFrame = global.requestAnimationFrame;
    const originalCancelAnimationFrame = global.cancelAnimationFrame;
    let lastFrameId = 0;
    global.requestAnimationFrame = jest.fn(() => ++lastFrameId);
    global.cancelAnimationFrame = jest.fn();

    const DummyComponent = () => {
      const [ref] = useResizeObserver();
      return <div ref={ref}></div>;
    };

    try {
      let unmount;
      act(() => {
        ({ unmount } = render(<DummyComponent />));
      });

      unmount();

      expect(global.cancelAnimationFrame).toHaveBeenCalledWith(lastFrameId);
    } finally {
      global.requestAnimationFrame = originalRequestAnimationFrame;
      global.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });
});