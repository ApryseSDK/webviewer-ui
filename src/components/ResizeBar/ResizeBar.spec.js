import React from 'react';
import { render, fireEvent } from '@testing-library/react';
import * as getRootNodeModule from '../../../src/helpers/getRootNode';

import triggerEvent from 'helpers/fireEvent';
import InstanceIdContext from 'src/context/InstanceIdContext';
import ResizeBar from './ResizeBar';

const TestResizeBar = withProviders(ResizeBar);

jest.mock('helpers/fireEvent', () => {
  return jest.fn();
});

jest.mock('hooks/useIsRTL', () => jest.fn(() => false));

describe('ResizeBar', () => {
  beforeEach(() => {
    jest.spyOn(getRootNodeModule, 'getInstanceNode').mockReturnValue(window);
    window.getBoundingClientRect = jest.fn(() => ({
      left: 0,
      right: 1024,
    }));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });


  it('Dragging the resize bar should trigger the panelResized event', () => {
    jest.useFakeTimers();
    const minWidth = 200;
    const dataElement = 'resizeBar';
    const { container } = render(<TestResizeBar onResize={jest.fn()} minWidth={minWidth} dataElement={dataElement} currentWidth={250} />
    );
    const resizeBar = container.querySelector('[data-element="resizeBar"]');
    // Simulate drag: mouse down at 100, move to 300 (delta = 200)
    fireEvent.mouseDown(resizeBar, { clientX: 100 });
    fireEvent.mouseMove(document, { clientX: 300 });
    jest.runAllTimers();
    // The event now carries the instance id, which is undefined outside an InstanceIdContext provider.
    expect(triggerEvent).toBeCalledWith('panelResized', [dataElement, 450], undefined, undefined);
    fireEvent.mouseUp(document);
    jest.useRealTimers();
  });


  describe('MultiViewerResizeBar', () => {

    beforeAll(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.clearAllMocks();
      jest.clearAllTimers();
    });

    afterAll(() => {
      jest.useRealTimers();
    });

    it('renders without crashing', () => {
      const { container } = render(
        <TestResizeBar
          onResize={() => {}}
          minWidth={100}
          dataElement="resize-bar"
          currentWidth={200}
        />
      );
      const bar = container.querySelector('.resize-bar');
      expect(bar).toBeInTheDocument();
    });

    it('calls onResize with correct delta in LTR', () => {
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar
          onResize={onResize}
          minWidth={100}
          dataElement="resize-bar"
          currentWidth={200}
        />
      );
      const bar = container.querySelector('.resize-bar');
      // Simulate drag: mouse down at 100, move to 120
      fireEvent.mouseDown(bar, { clientX: 100 });
      fireEvent.mouseMove(document, { clientX: 120 });
      jest.runAllTimers();
      expect(onResize).toHaveBeenCalledWith(220);
      fireEvent.mouseUp(document);
    });

    it('calls onResize with correct delta in RTL', () => {
      const useIsRTL = require('hooks/useIsRTL');
      useIsRTL.mockReturnValue(true);
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar
          onResize={onResize}
          minWidth={100}
          dataElement="resize-bar"
          currentWidth={200}
        />
      );
      expect(useIsRTL()).toEqual(true);
      const bar = container.querySelector('.resize-bar');
      // Simulate drag: mouse down at 100, move to 120 (RTL: delta is -20)
      fireEvent.mouseDown(bar, { clientX: 100 });
      fireEvent.mouseMove(document, { clientX: 120 });
      jest.runAllTimers();
      expect(onResize).toHaveBeenCalledWith(180);
      fireEvent.mouseUp(document);
    });
  });

  describe('Resize bar with multiple instances', () => {
    const MIN_WIDTH = 100;
    const MOCK_HOST_RECT = { left: 50, right: 600 };
    const MOUSE_MOVEMENT_DISTANCE = 400;

    beforeAll(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.clearAllMocks();
      jest.clearAllTimers();
      jest.restoreAllMocks();
    });

    afterAll(() => {
      jest.useRealTimers();
    });

    const setupResizeBar = ({ instanceRect = MOCK_HOST_RECT } = {}) => {
      jest.spyOn(getRootNodeModule, 'getInstanceRect').mockReturnValue(instanceRect);
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={MIN_WIDTH} dataElement="resize-bar" />
      );
      const bar = container.querySelector('.resize-bar');
      return { bar, onResize };
    };

    it('should use local host rect for a panel resize', () => {
      const expectedDisplacement = MOUSE_MOVEMENT_DISTANCE - MOCK_HOST_RECT.left;
      const { bar, onResize } = setupResizeBar();

      fireEvent.mouseDown(bar);
      fireEvent.mouseMove(document, { clientX: MOUSE_MOVEMENT_DISTANCE });
      jest.runAllTimers();

      expect(onResize).toHaveBeenCalledWith(expectedDisplacement);
      expect(getRootNodeModule.getInstanceRect).toHaveBeenCalledWith(bar);
      fireEvent.mouseUp(document);
    });
  });

  describe('Touch', () => {
    const getBar = (container) => container.querySelector('[data-element="resizeBar"]');
    const touchAt = (clientX) => ({ touches: [{ clientX }], changedTouches: [{ clientX }] });

    beforeEach(() => {
      jest.clearAllMocks();
      jest.useRealTimers();
    });

    it('should cycle presets on a single tap', () => {
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" width={280} />
      );
      const bar = getBar(container);
      fireEvent.touchStart(bar, touchAt(100));
      fireEvent.touchEnd(bar, touchAt(100));
      expect(onResize).toHaveBeenLastCalledWith(400);
    });

    it('should resize by dragging with one finger', () => {
      jest.useFakeTimers();
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={100} dataElement="resizeBar" currentWidth={200} width={200} />
      );
      const bar = getBar(container);
      fireEvent.touchStart(bar, touchAt(100));
      fireEvent.touchMove(document, touchAt(120));
      jest.runAllTimers();
      expect(onResize).toHaveBeenLastCalledWith(220);
      fireEvent.touchEnd(document, touchAt(120));
      jest.useRealTimers();
    });

    it('should not cycle presets on the tap that ends a touch drag', () => {
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={100} dataElement="resizeBar" currentWidth={200} width={200} />
      );
      const bar = getBar(container);
      fireEvent.touchStart(bar, touchAt(100));
      fireEvent.touchMove(document, touchAt(130));
      fireEvent.touchEnd(bar, touchAt(130));
      expect(onResize).not.toHaveBeenCalledWith(280);
      expect(onResize).not.toHaveBeenCalledWith(400);
    });

    it('should not cycle presets on a tap after the touch was cancelled', () => {
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" width={280} />
      );
      const bar = getBar(container);
      fireEvent.touchStart(bar, touchAt(100));
      fireEvent.touchCancel(document, touchAt(100));
      onResize.mockClear();
      // A later tap somewhere else on the page must not resize this bar.
      fireEvent.touchEnd(document.body, touchAt(100));
      expect(onResize).not.toHaveBeenCalled();
    });

    it('should still ignore a plain mouse click', () => {
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" width={280} />
      );
      fireEvent.click(getBar(container));
      expect(onResize).not.toHaveBeenCalled();
    });
  });

  describe('Keyboard resizing', () => {
    const getBar = (container) => container.querySelector('[data-element="resizeBar"]');

    beforeEach(() => {
      jest.clearAllMocks();
      jest.useRealTimers();
      require('hooks/useIsRTL').mockReturnValue(false);
    });

    afterEach(() => {
      require('hooks/useIsRTL').mockReturnValue(false);
    });

    it('should be focusable and exposed as a slider', () => {
      const { container } = render(
        <TestResizeBar onResize={jest.fn()} minWidth={200} dataElement="resizeBar" width={300} />
      );
      const bar = getBar(container);
      expect(bar).toHaveAttribute('role', 'slider');
      expect(bar).toHaveAttribute('tabindex', '0');
      expect(bar).toHaveAttribute('aria-valuenow', '300');
      expect(bar).toHaveAttribute('aria-valuemin', '200');
      expect(bar).toHaveAttribute('aria-valuemax');
    });

    it('should widen a left-side panel by one step on ArrowRight', () => {
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" width={300} />
      );
      fireEvent.keyDown(getBar(container), { key: 'ArrowRight' });
      expect(onResize).toHaveBeenCalledWith(310);
      expect(triggerEvent).toHaveBeenCalledWith('panelResized', ['resizeBar', 310], undefined, undefined);
    });

    it('should narrow a left-side panel on ArrowLeft but never below the minimum width', () => {
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" width={205} />
      );
      fireEvent.keyDown(getBar(container), { key: 'ArrowLeft' });
      expect(onResize).toHaveBeenCalledWith(200);
    });

    it('should reverse the arrow direction for a right-side panel', () => {
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" width={300} leftDirection />
      );
      fireEvent.keyDown(getBar(container), { key: 'ArrowLeft' });
      expect(onResize).toHaveBeenCalledWith(310);
    });

    it('should flip the arrow direction in RTL for a bar that uses currentWidth', () => {
      require('hooks/useIsRTL').mockReturnValue(true);
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" currentWidth={300} />
      );
      fireEvent.keyDown(getBar(container), { key: 'ArrowRight' });
      expect(onResize).toHaveBeenCalledWith(290);
    });

    it('should not flip the arrow direction in RTL for a panel bar that only passes width', () => {
      require('hooks/useIsRTL').mockReturnValue(true);
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" width={300} />
      );
      fireEvent.keyDown(getBar(container), { key: 'ArrowRight' });
      expect(onResize).toHaveBeenCalledWith(310);
    });

    it('should expose the current width as value text', () => {
      const { container } = render(
        <TestResizeBar onResize={jest.fn()} minWidth={200} dataElement="resizeBar" width={310} />
      );
      expect(getBar(container).getAttribute('aria-valuetext')).toContain('310');
    });

    it('should name the panel in the label and the value text when a panel name is given', () => {
      const { container } = render(
        <TestResizeBar onResize={jest.fn()} minWidth={200} dataElement="resizeBar" width={310} panelName="Comments" />
      );
      expect(getBar(container).getAttribute('aria-label')).toContain('Comments');
      expect(getBar(container).getAttribute('aria-valuetext')).toMatch(/^Comments panel, .*310/);
    });

    it('should use the generic label and value text without a panel name', () => {
      const { container } = render(
        <TestResizeBar onResize={jest.fn()} minWidth={200} dataElement="resizeBar" width={310} />
      );
      expect(getBar(container).getAttribute('aria-label')).not.toContain('Comments');
      expect(getBar(container).getAttribute('aria-valuetext')).toContain('310');
      expect(getBar(container).getAttribute('aria-valuetext')).not.toContain(',');
    });

    it('should jump to the minimum width on Home and the maximum width on End', () => {
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" width={300} />
      );
      fireEvent.keyDown(getBar(container), { key: 'Home' });
      expect(onResize).toHaveBeenLastCalledWith(200);
      fireEvent.keyDown(getBar(container), { key: 'End' });
      expect(onResize).toHaveBeenLastCalledWith(window.innerWidth);
    });

    it('should ignore keys other than the arrows and Enter', () => {
      const onResize = jest.fn();
      const { container } = render(
        <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" width={300} />
      );
      fireEvent.keyDown(getBar(container), { key: 'a' });
      expect(onResize).not.toHaveBeenCalled();
    });

    it('should send the drag resized event to the instance that owns the bar', () => {
      jest.useFakeTimers();
      const onResizeB = jest.fn();
      const { container } = render(
        <>
          <InstanceIdContext.Provider value={1}>
            <TestResizeBar onResize={jest.fn()} minWidth={100} dataElement="resizeBarA" currentWidth={300} />
          </InstanceIdContext.Provider>
          <InstanceIdContext.Provider value={2}>
            <TestResizeBar onResize={onResizeB} minWidth={100} dataElement="resizeBarB" currentWidth={400} />
          </InstanceIdContext.Provider>
        </>
      );
      const barB = container.querySelector('[data-element="resizeBarB"]');
      fireEvent.mouseDown(barB, { clientX: 100 });
      fireEvent.mouseMove(document, { clientX: 130 });
      jest.runAllTimers();
      fireEvent.mouseUp(document);
      expect(triggerEvent).toHaveBeenCalledWith('panelResized', ['resizeBarB', 430], undefined, 2);
      jest.useRealTimers();
    });

    it('should send the resized event to the instance that owns the bar', () => {
      const onResizeA = jest.fn();
      const onResizeB = jest.fn();
      const { container } = render(
        <>
          <InstanceIdContext.Provider value={1}>
            <TestResizeBar onResize={onResizeA} minWidth={200} dataElement="resizeBarA" width={300} />
          </InstanceIdContext.Provider>
          <InstanceIdContext.Provider value={2}>
            <TestResizeBar onResize={onResizeB} minWidth={200} dataElement="resizeBarB" width={400} />
          </InstanceIdContext.Provider>
        </>
      );
      fireEvent.keyDown(container.querySelector('[data-element="resizeBarB"]'), { key: 'ArrowRight' });
      fireEvent.keyDown(container.querySelector('[data-element="resizeBarA"]'), { key: 'ArrowRight' });
      expect(triggerEvent).toHaveBeenCalledWith('panelResized', ['resizeBarB', 410], undefined, 2);
      expect(triggerEvent).toHaveBeenCalledWith('panelResized', ['resizeBarA', 310], undefined, 1);
    });

    describe('size presets', () => {
      it('should cycle small, medium, large and back to small on repeated Enter presses', () => {
        const onResize = jest.fn();
        const renderAt = (width) => (
          <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" width={width} />
        );
        const { container, rerender } = render(renderAt(280));
        fireEvent.keyDown(getBar(container), { key: 'Enter' });
        expect(onResize).toHaveBeenLastCalledWith(400);
        rerender(renderAt(400));
        fireEvent.keyDown(getBar(container), { key: 'Enter' });
        expect(onResize).toHaveBeenLastCalledWith(560);
        rerender(renderAt(560));
        fireEvent.keyDown(getBar(container), { key: 'Enter' });
        expect(onResize).toHaveBeenLastCalledWith(280);
      });

      it('should move to the next larger preset from a width between presets', () => {
        const onResize = jest.fn();
        const { container } = render(
          <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" width={300} />
        );
        fireEvent.keyDown(getBar(container), { key: 'Enter' });
        expect(onResize).toHaveBeenLastCalledWith(400);
      });

      it('should not resize on a plain mouse click', () => {
        const onResize = jest.fn();
        const { container } = render(
          <TestResizeBar onResize={onResize} minWidth={200} dataElement="resizeBar" width={280} />
        );
        fireEvent.click(getBar(container));
        expect(onResize).not.toHaveBeenCalled();
      });

      it('should not resize on the click that follows a drag', () => {
        const onResize = jest.fn();
        const { container } = render(
          <TestResizeBar onResize={onResize} minWidth={100} dataElement="resizeBar" currentWidth={250} width={250} />
        );
        const bar = getBar(container);
        fireEvent.mouseDown(bar, { clientX: 100 });
        fireEvent.mouseMove(document, { clientX: 130 });
        fireEvent.mouseUp(document);
        onResize.mockClear();
        fireEvent.click(bar);
        expect(onResize).not.toHaveBeenCalled();
      });

      it('should not cycle presets for a bar that only has currentWidth, such as the compare divider', () => {
        const onResize = jest.fn();
        const { container } = render(
          <TestResizeBar onResize={onResize} minWidth={100} dataElement="resizeBar" currentWidth={300} />
        );
        fireEvent.keyDown(getBar(container), { key: 'Enter' });
        expect(onResize).not.toHaveBeenCalled();
        // Arrow keys still resize it.
        fireEvent.keyDown(getBar(container), { key: 'ArrowRight' });
        expect(onResize).toHaveBeenCalledWith(310);
      });
    });
  });
});
