import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import rootReducer from 'src/redux/reducers/rootReducer';
import actions from 'actions';
import CellSortButton from './CellSortButton';

// The column-aware labels and the sort itself are covered with the real configs in CellSortButton.wiring.spec.js.
// This spec covers what the button shows when it has no column to name, or when it is given a title.
const renderButton = (props, topLeftColumn = null) => {
  const store = configureStore({ reducer: rootReducer() });
  store.dispatch(actions.setActiveCellRange({ activeCellRange: 'A1', cellProperties: { topLeftColumn } }));
  return render(
    <Provider store={store}>
      <CellSortButton type="presetButton" {...props} />
    </Provider>
  );
};

describe('CellSortButton', () => {
  it.each([
    ['sortAscending', 'Sort ascending'],
    ['sortDescending', 'Sort descending'],
  ])('should fall back to the generic title for %s when no column is selected', (sortType, expectedTitle) => {
    renderButton({ sortType });
    expect(screen.getByRole('button', { name: expectedTitle })).toBeInTheDocument();
  });

  it('should fall back to the generic label for a flyout item when no column is selected', () => {
    renderButton({ sortType: 'sortAscending', isFlyoutItem: true, onClickHandler: () => () => {} });
    expect(screen.getByRole('button', { name: 'Sort ascending' })).toBeInTheDocument();
  });

  it('should use a custom title instead of the column-aware one when it is provided', () => {
    renderButton({ sortType: 'sortAscending', title: 'My custom title' }, 4);
    expect(screen.getByRole('button', { name: 'My custom title' })).toBeInTheDocument();
  });
});
