import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import FlyoutContainer from '../FlyoutContainer';
import actions from 'actions';
import { configureStore } from '@reduxjs/toolkit';
import rootReducer from 'src/redux/reducers/rootReducer';
import { isMobileSize } from 'helpers/getDeviceSize';

jest.mock('core', () => ({
  getDocument: jest.fn(),
  getDocumentViewer: () => {},
  isFullPDFEnabled: jest.fn(() => false),
  addEventListener: jest.fn(),
}));

jest.mock('helpers/fireEvent', () => ({
  __esModule: true,
  default: jest.fn(),
  fireError: jest.fn(),
}));

jest.mock('helpers/getDeviceSize', () => ({
  isMobileSize: jest.fn(() => true),
}));

describe('Flyout', () => {
  describe('Mobile', () => {
    let store;
    const mobileTestFlyout = 'mobileTestFlyout';

    beforeEach(() => {
      store = configureStore({
        reducer: rootReducer(),
        middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false })
      });
      store.dispatch(actions.addFlyout({
        dataElement: mobileTestFlyout,
        items: [{ label: 'Mobile Item' }],
      }));
    });

    afterEach(() => {
      jest.clearAllMocks();
    });

    it('renders mobile Flyout when device is mobile size and desktopOnlyMode is disabled', () => {
      store.dispatch(actions.setActiveFlyout(mobileTestFlyout));
      store.dispatch(actions.openElement(mobileTestFlyout));

      const { container } = render(
        <Provider store={store}>
          <FlyoutContainer />
        </Provider>
      );

      const flyout = container.querySelector('.Flyout');
      const mobileFlyout = container.querySelector('.Flyout.mobile');

      expect(flyout).toBeInTheDocument();
      expect(mobileFlyout).toBeInTheDocument();
    });

    it('does not open mobile Flyout when device is mobile size and isDesktopOnlyMode is enabled', () => {
      store.dispatch(actions.setActiveFlyout(mobileTestFlyout));
      store.dispatch(actions.openElement(mobileTestFlyout));
      store.dispatch(actions.setEnableDesktopOnlyMode(true));

      const { container } = render(
        <Provider store={store}>
          <FlyoutContainer />
        </Provider>
      );

      const flyout = container.querySelector('.Flyout');
      const mobileFlyout = container.querySelector('.Flyout.mobile');

      expect(flyout).toBeInTheDocument();
      expect(mobileFlyout).not.toBeInTheDocument();
    });
  });

  describe('Resize observer', () => {
    let store;
    let originalResizeObserver;
    let animationFrames;

    beforeEach(() => {
      store = configureStore({
        reducer: rootReducer(),
        middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false })
      });
      isMobileSize.mockReturnValue(false);
      store.dispatch(actions.addFlyout({
        dataElement: 'resizeTestFlyout',
        items: [{ label: 'Resize Item' }],
      }));
      store.dispatch(actions.setActiveFlyout('resizeTestFlyout'));
      store.dispatch(actions.setFlyoutToggleElement('missingResizeTestToggle'));
      store.dispatch(actions.openElement('resizeTestFlyout'));
      originalResizeObserver = global.ResizeObserver;
      animationFrames = [];
    });

    afterEach(() => {
      global.ResizeObserver = originalResizeObserver;
      jest.restoreAllMocks();
      jest.clearAllMocks();
    });

    it('recalculates overflow after the flyout resizes', () => {
      let onResize;
      global.ResizeObserver = jest.fn().mockImplementation((callback) => {
        onResize = callback;
        return { observe: jest.fn(), disconnect: jest.fn() };
      });
      jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
        animationFrames.push(callback);
        return animationFrames.length;
      });

      const { container } = render(
        <Provider store={store}>
          <FlyoutContainer />
        </Provider>
      );

      const flyout = container.querySelector('.Flyout');
      const flyoutMenu = container.querySelector('.FlyoutContainer');
      const flyoutChildren = Array.from(flyout.firstChild.children);
      const appElement = document.getElementById(window.storybook ? 'storybook-root' : 'app');
      const createRect = (bottom, height = 100) => ({
        top: 0,
        left: 0,
        right: 100,
        bottom,
        width: 100,
        height,
      });
      let childBottom = 99;
      jest.spyOn(appElement, 'getBoundingClientRect').mockReturnValue(createRect(500, 500));
      jest.spyOn(flyout, 'getBoundingClientRect').mockReturnValue(createRect(100));
      flyoutChildren.forEach((child) => {
        jest.spyOn(child, 'getBoundingClientRect').mockImplementation(() => createRect(childBottom));
      });

      expect(flyoutChildren.length).toBeGreaterThan(0);
      expect(onResize).toEqual(expect.any(Function));
      expect(flyoutMenu).not.toHaveClass('overflow');
      childBottom = 101;

      const framesBeforeResize = animationFrames.length;
      act(() => {
        onResize();
      });
      expect(flyoutMenu).not.toHaveClass('overflow');

      const resizeCallbacks = animationFrames.slice(framesBeforeResize);
      act(() => {
        resizeCallbacks.forEach((callback) => callback());
      });
      expect(flyoutMenu).toHaveClass('overflow');
    });
  });

  describe('Error boundary', () => {
    let store;
    let consoleErrorSpy;

    beforeEach(() => {
      store = configureStore({
        reducer: rootReducer(),
        middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false })
      });
      isMobileSize.mockReturnValue(true);
      store.dispatch(actions.setEnableDesktopOnlyMode(false));
      consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
      consoleErrorSpy.mockRestore();
      jest.clearAllMocks();
    });

    it('renders the flyout fallback and does not propagate when a flyout item throws', () => {
      const ThrowingItem = () => {
        throw new Error('Flyout item crash');
      };
      const crashFlyout = 'crashFlyout';
      store.dispatch(actions.addFlyout({
        dataElement: crashFlyout,
        items: [<ThrowingItem key="throwing-item" />],
      }));
      store.dispatch(actions.setActiveFlyout(crashFlyout));
      store.dispatch(actions.openElement(crashFlyout));

      let container;
      expect(() => {
        ({ container } = render(
          <Provider store={store}>
            <FlyoutContainer />
          </Provider>
        ));
      }).not.toThrow();

      // The positioned flyout shell should still render so the fallback stays anchored.
      expect(container.querySelector('.Flyout')).toBeInTheDocument();
      expect(container.querySelector('.error-boundary--flyout')).toBeInTheDocument();
      expect(screen.getByText('Something went wrong here.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    });

    it('keeps mobile shell affordances when flyout content crashes', () => {
      const ThrowingItem = () => {
        throw new Error('Flyout item crash on mobile');
      };
      const crashFlyout = 'mobileCrashFlyout';
      store.dispatch(actions.addFlyout({
        dataElement: crashFlyout,
        items: [<ThrowingItem key="throwing-mobile-item" />],
      }));
      store.dispatch(actions.setActiveFlyout(crashFlyout));
      store.dispatch(actions.openElement(crashFlyout));

      const { container } = render(
        <Provider store={store}>
          <FlyoutContainer />
        </Provider>
      );

      expect(container.querySelector('.Flyout.mobile')).toBeInTheDocument();
      expect(container.querySelector('.swipe-indicator')).toBeInTheDocument();
      expect(container.querySelector('.error-boundary--flyout')).toBeInTheDocument();
    });
  });
});
