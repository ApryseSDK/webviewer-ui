import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import rootReducer from 'reducers/rootReducer';
import actions from 'actions';
import selectors from 'selectors';
import * as fireEvent from 'helpers/fireEvent';
import Events from 'constants/events';
import TabManager from 'helpers/TabManager';
import TabsHeader from './TabsHeader';

jest.mock('core', () => ({
  closeDocument: jest.fn(),
  loadDocument: jest.fn(() => Promise.resolve()),
  getDocumentViewer: jest.fn(() => ({
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })),
  getDocumentViewers: jest.fn(() => []),
  getDocument: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
}));
jest.mock('helpers/fireEvent', () => ({
  __esModule: true,
  default: jest.fn(() => Promise.resolve()),
  fireError: jest.fn(),
  getEventHandler: () => ({ addEventListener: jest.fn(), removeEventListener: jest.fn() }),
}));
jest.mock('helpers/getHashParameters', () => ({
  __esModule: true,
  default: jest.fn((param, defaultVal) => param === 'disableIndexedDB' ? true : defaultVal),
}));

const TestTabsHeader = withI18n(TabsHeader);

describe('TabsHeader', () => {
  let store;
  let tabManager;

  const getTabCount = () => selectors.getTabs(store.getState()).length;
  const addBlankAndNoZoomTabs = () => act(async () => {
    await tabManager.addTab('/test-files/blank.pdf', { setActive: false });
    await tabManager.addTab('/test-files/NoZoom.pdf', { setActive: false });
  });
  const getTabNames = () => screen.getAllByRole('tab').map((tab) => tab.getAttribute('aria-label'));
  const getFiredEvents = (eventName) => fireEvent.default.mock.calls.filter(([name]) => name === eventName);

  beforeEach(() => {
    fireEvent.default.mockClear();
    store = configureStore({
      reducer: rootReducer(),
      middleware: (getDefaultMiddleware) => getDefaultMiddleware({ immutableCheck: false, serializableCheck: false }),
    });
    tabManager = new TabManager(['/test-files/portfolio-sample.pdf'], [], store);
    store.dispatch(actions.setMultiTab(true));
    store.dispatch(actions.setTabManager(tabManager));

    render(
      <Provider store={store}>
        <TestTabsHeader />
      </Provider>
    );
  });

  it('should show a tab for each added document', async () => {
    await addBlankAndNoZoomTabs();

    expect(getTabCount()).toBe(3);
    expect(screen.getByRole('tab', { name: 'portfolio-sample' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'blank' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'NoZoom' })).toBeInTheDocument();
    expect(getFiredEvents(Events.TAB_ADDED)).toHaveLength(2);
  });

  it('should reorder the tabs and fire the moved event when a tab is moved', async () => {
    await addBlankAndNoZoomTabs();

    act(() => {
      tabManager.moveTab(2, 0);
    });

    expect(getTabNames()).toEqual(['NoZoom', 'portfolio-sample', 'blank']);
    expect(getFiredEvents(Events.TAB_MOVED)).toHaveLength(1);
  });

  it('should remove the tab and fire the deleted event when its close button is clicked', async () => {
    await addBlankAndNoZoomTabs();

    await userEvent.click(screen.getByRole('button', { name: 'Close NoZoom' }));

    await waitFor(() => {
      expect(screen.queryByRole('tab', { name: 'NoZoom' })).not.toBeInTheDocument();
    });
    expect(getTabCount()).toBe(2);
    expect(screen.getByRole('tab', { name: 'blank' })).toBeInTheDocument();
    expect(getFiredEvents(Events.TAB_DELETED)).toHaveLength(1);
  });
});
