import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import rootReducer from 'src/redux/reducers/rootReducer';
import selectors from 'selectors';
import ToolButton from 'components/ToolButton';
import onToolModeUpdated from './onToolModeUpdated';

const EDIT = 'AnnotationEdit';
const RECTANGLE = 'AnnotationCreateRectangle';
const LABELS = { [EDIT]: 'Select', [RECTANGLE]: 'Rectangle' };

describe('onToolModeUpdated', () => {
  let store;
  let handler;
  let currentTool;

  // Mimics DocumentViewer.setToolMode firing toolModeUpdated(newTool, oldTool)
  const switchTool = (name) => {
    const oldTool = currentTool;
    currentTool = { name, defaults: {} };
    act(() => handler(currentTool, oldTool));
  };

  const getButton = (toolName) => screen.getByRole('button', { name: LABELS[toolName] });

  // Store-level check, mirroring how ToolButton derives its active state
  const isToolActive = (toolName) => selectors.getActiveToolName(store.getState()) === toolName;

  beforeEach(() => {
    store = configureStore({
      reducer: rootReducer(),
      middleware: (getDefault) => getDefault({ serializableCheck: false, immutableCheck: false }),
    });
    handler = onToolModeUpdated(store.dispatch, store);
    currentTool = { name: EDIT, defaults: {} };

    render(
      <Provider store={store}>
        <ToolButton toolName={EDIT} />
        <ToolButton toolName={RECTANGLE} />
      </Provider>,
    );
  });

  it('should show only the edit tool as active when switching back to it programmatically', () => {
    switchTool(RECTANGLE);
    expect(isToolActive(RECTANGLE)).toBe(true);
    expect(isToolActive(EDIT)).toBe(false);
    expect(getButton(RECTANGLE)).toHaveAttribute('aria-current', 'true');
    expect(getButton(EDIT)).toHaveAttribute('aria-current', 'false');

    switchTool(EDIT);
    expect(isToolActive(EDIT)).toBe(true);
    expect(isToolActive(RECTANGLE)).toBe(false);
    expect(getButton(EDIT)).toHaveAttribute('aria-current', 'true');
    expect(getButton(RECTANGLE)).toHaveAttribute('aria-current', 'false');
  });
});
