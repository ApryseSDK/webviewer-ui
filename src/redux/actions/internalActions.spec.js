import { configureStore } from '@reduxjs/toolkit';
import rootReducer from 'src/redux/reducers/rootReducer';
import actions from 'actions';
import selectors from 'selectors';
import DataElements from 'constants/dataElement';

describe('openDocumentLoadingScreen', () => {
  it('closes open modals when a new document starts loading', () => {
    const store = configureStore({ reducer: rootReducer() });
    store.dispatch(actions.openElement(DataElements.INSERT_PAGE_MODAL));
    expect(selectors.isElementOpen(store.getState(), DataElements.INSERT_PAGE_MODAL)).toBe(true);

    store.dispatch(actions.openDocumentLoadingScreen(1));

    expect(selectors.isElementOpen(store.getState(), DataElements.INSERT_PAGE_MODAL)).toBe(false);
    expect(selectors.isElementOpen(store.getState(), DataElements.LOADING_MODAL)).toBe(true);
  });

  it('does not close a modal opened by another viewer that is still loading', () => {
    const store = configureStore({ reducer: rootReducer() });
    store.dispatch(actions.openDocumentLoadingScreen(1));
    store.dispatch(actions.openElement(DataElements.PASSWORD_MODAL));

    store.dispatch(actions.openDocumentLoadingScreen(2));

    expect(selectors.isElementOpen(store.getState(), DataElements.PASSWORD_MODAL)).toBe(true);
  });
});
