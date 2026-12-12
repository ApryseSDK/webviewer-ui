import React from 'react';
import { render, act, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import rootReducer from 'reducers/rootReducer';
import useCore from 'hooks/useCore';
import core from 'core';
import * as getRootNodeModule from 'src/helpers/getRootNode';
import TextEditingPanelContainer from './TextEditingPanelContainer';
import TextEditingPanel from './TextEditingPanel';
import selectors from 'selectors';
import DataElements from 'constants/dataElement';

jest.mock('core');
jest.mock('hooks/useCore');
jest.mock('./TextEditingPanel', () => ({ __esModule: true, default: jest.fn(() => null) }));

// eslint-disable-next-line custom/no-hex-colors
const testColorHex = '#FF0000';

describe('TextEditingPanelContainer', () => {
  let store;
  let mockGetContentBoxAttributes;
  let mockAddEventListener;
  let mockIsInContentEditMode;
  let mockSendToFront;
  const originalWindowInstance = window.instance;
  const originalWindowCore = window.Core;

  function createMockAnnotation(contentBoxId = 'box-1') {
    return {
      isContentEditPlaceholder: () => true,
      getContentEditType: () => 'text',
      getCustomData: (key) => (key === 'contentEditBoxId' ? contentBoxId : undefined),
    };
  }

  // Selecting the annotation is how the panel normally learns which content box to show;
  // it exercises the same 'annotationSelected' listener the panel already relies on.
  // setContentEditPanelProperties is fire-and-forget from the listener's perspective, so
  // callers must waitFor the resulting attribute fetch rather than await this function.
  function selectAnnotation(annotation) {
    const handler = mockAddEventListener.mock.calls.find(([eventName]) => eventName === 'annotationSelected')[1];
    act(() => {
      handler([annotation], 'selected');
    });
  }

  function fireUndoRedoStatusChanged() {
    // The listener effect depends on selectedContentBox, so it re-subscribes with a fresh
    // closure each time a box is selected/deselected; always use the most recent registration.
    const calls = window.instance.Core.ContentEdit.addEventListener.mock.calls
      .filter(([eventName]) => eventName === 'undoRedoStatusChanged');
    const handler = calls[calls.length - 1][1];
    act(() => {
      handler();
    });
  }

  // Mirrors how the panel actually learns an editor session started, so contentEditorRef.current
  // becomes truthy the same way it would in the app.
  function fireContentBoxEditStarted(payload = { insertHyperlink: jest.fn() }) {
    const call = mockAddEventListener.mock.calls.find(([eventName]) => eventName === 'contentBoxEditStarted');
    if (!call) {
      throw new Error('contentBoxEditStarted listener was not registered');
    }
    const [, handler] = call;
    act(() => {
      handler(payload);
    });
  }

  beforeEach(() => {
    jest.spyOn(getRootNodeModule, 'getInstanceNode').mockReturnValue(globalThis);

    store = configureStore({
      reducer: rootReducer(),
      middleware: (getDefaultMiddleware) => getDefaultMiddleware({ immutableCheck: false, serializableCheck: false }),
    });

    mockGetContentBoxAttributes = jest.fn().mockResolvedValue({
      fontName: 'Arial', fontSize: '12', textAlign: 'left', bold: false, italic: false, underline: false, strike: false, fontColors: [],
    });
    mockAddEventListener = jest.fn();
    mockIsInContentEditMode = jest.fn().mockReturnValue(true);
    mockSendToFront = jest.fn();

    // useOnContentEditHistoryUndoRedoChanged imports the `core` singleton directly (not via useCore).
    core.getDocumentViewer.mockReturnValue({
      getContentEditHistoryManager: () => ({ canUndo: () => false, canRedo: () => false }),
      getContentEditManager: () => ({ undo: jest.fn(), redo: jest.fn() }),
    });

    useCore.mockReturnValue({
      core: {
        addEventListener: mockAddEventListener,
        removeEventListener: jest.fn(),
        getContentEditManager: () => ({ isInContentEditMode: mockIsInContentEditMode }),
        getDocumentViewer: () => ({
          getContentEditManager: () => ({
            getContentBoxAttributes: mockGetContentBoxAttributes,
            sendToFront: mockSendToFront,
          }),
          getContentEditHistoryManager: () => ({ canUndo: () => false, canRedo: () => false }),
        }),
      },
    });

    window.Core = { ...(originalWindowCore ?? {}), ContentEdit: { addEventListener: jest.fn(), removeEventListener: jest.fn() } };
    window.instance = {
      Core: {
        Annotations: { Color: jest.fn((value) => ({ toHexString: () => value })) },
        ContentEdit: {
          Types: { TEXT: 'text', OBJECT: 'object' },
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          getContentEditingFonts: jest.fn().mockResolvedValue([]),
          setContentFont: jest.fn(),
          setContentFontSize: jest.fn(),
          alignContents: jest.fn(),
          setTextAttributes: jest.fn(),
          setTextColor: jest.fn(),
          toggleBoldContents: jest.fn(),
        },
      },
    };
  });

  afterEach(() => {
    window.instance = originalWindowInstance;
    window.Core = originalWindowCore;
    // clearAllMocks() only clears call history; it doesn't restore the spied implementation.
    getRootNodeModule.getInstanceNode.mockRestore();
    jest.clearAllMocks();
  });

  it('should re-fetch content box attributes when undo/redo status changes while a box is selected', async () => {
    render(
      <Provider store={store}>
        <TextEditingPanelContainer />
      </Provider>,
    );

    selectAnnotation(createMockAnnotation('box-1'));
    await waitFor(() => expect(mockGetContentBoxAttributes).toHaveBeenCalledTimes(1));
    expect(mockGetContentBoxAttributes).toHaveBeenCalledWith('box-1');

    fireUndoRedoStatusChanged();

    await waitFor(() => expect(mockGetContentBoxAttributes).toHaveBeenCalledTimes(2));
    expect(mockGetContentBoxAttributes).toHaveBeenLastCalledWith('box-1');
  });

  it('should not re-fetch attributes on undo/redo status changes when no box is selected', async () => {
    render(
      <Provider store={store}>
        <TextEditingPanelContainer />
      </Provider>,
    );

    fireUndoRedoStatusChanged();
    await act(async () => {});

    expect(mockGetContentBoxAttributes).not.toHaveBeenCalled();
  });

  it('should not re-fetch attributes on undo/redo status changes while a content box editor is actively open', async () => {
    render(
      <Provider store={store}>
        <TextEditingPanelContainer />
      </Provider>,
    );

    selectAnnotation(createMockAnnotation('box-1'));
    await waitFor(() => expect(mockGetContentBoxAttributes).toHaveBeenCalledTimes(1));

    fireContentBoxEditStarted();
    fireUndoRedoStatusChanged();
    await act(async () => {});

    expect(mockGetContentBoxAttributes).toHaveBeenCalledTimes(1);
  });

  it('should not re-fetch attributes on undo/redo status changes when not in content edit mode', async () => {
    render(
      <Provider store={store}>
        <TextEditingPanelContainer />
      </Provider>,
    );

    selectAnnotation(createMockAnnotation('box-1'));
    await waitFor(() => expect(mockGetContentBoxAttributes).toHaveBeenCalledTimes(1));

    mockIsInContentEditMode.mockReturnValue(false);
    fireUndoRedoStatusChanged();
    await act(async () => {});

    expect(mockGetContentBoxAttributes).toHaveBeenCalledTimes(1);
  });

  describe('panel handlers', () => {
    const latestProps = () => TextEditingPanel.mock.calls[TextEditingPanel.mock.calls.length - 1][0];

    async function renderWithSelectedBox() {
      render(
        <Provider store={store}>
          <TextEditingPanelContainer />
        </Provider>,
      );
      selectAnnotation(createMockAnnotation('box-1'));
      await waitFor(() => expect(mockGetContentBoxAttributes).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(latestProps().textEditProperties.Font).toBe('Arial'));
    }

    let errorSpy;

    beforeEach(() => {
      errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
      errorSpy.mockRestore();
    });

    it('should pass the content box attributes to the panel', async () => {
      await renderWithSelectedBox();

      expect(latestProps().contentSelectMode).toBe(true);
      expect(latestProps().imageSelectMode).toBe(false);
      expect(latestProps().textEditProperties).toMatchObject({ Font: 'Arial', FontSize: '12' });
    });

    it('should apply font changes to the selected content box', async () => {
      await renderWithSelectedBox();

      act(() => latestProps().handlePropertyChange('Font', 'Helvetica'));

      expect(window.instance.Core.ContentEdit.setContentFont).toHaveBeenCalledWith(expect.anything(), 'Helvetica');
    });

    it('should store the alignment in the format', async () => {
      await renderWithSelectedBox();

      act(() => latestProps().handlePropertyChange('TextAlign', 'center'));

      expect(window.instance.Core.ContentEdit.alignContents).toHaveBeenCalled();
      expect(latestProps().format.textAlign).toBe('center');
    });

    it('should log and keep the format when applying a property fails', async () => {
      await renderWithSelectedBox();
      window.instance.Core.ContentEdit.alignContents.mockImplementation(() => {
        throw new Error('failed');
      });

      act(() => latestProps().handlePropertyChange('TextAlign', 'center'));

      expect(errorSpy).toHaveBeenCalled();
      expect(latestProps().format.textAlign).not.toBe('center');
    });

    it('should toggle a text format and update the format state', async () => {
      await renderWithSelectedBox();

      act(() => latestProps().handleTextFormatChange('bold')());

      expect(window.instance.Core.ContentEdit.toggleBoldContents).toHaveBeenCalled();
      expect(latestProps().format.bold).toBe(true);
    });

    it('should not toggle a text format or update the format when no content box is selected', async () => {
      render(
        <Provider store={store}>
          <TextEditingPanelContainer />
        </Provider>,
      );

      act(() => latestProps().handleTextFormatChange('bold')());

      expect(window.instance.Core.ContentEdit.toggleBoldContents).not.toHaveBeenCalled();
      expect(latestProps().format.bold).toBeUndefined();
    });

    it('should log and keep the format when a toggle fails', async () => {
      await renderWithSelectedBox();
      window.instance.Core.ContentEdit.toggleBoldContents.mockImplementation(() => {
        throw new Error('failed');
      });

      act(() => latestProps().handleTextFormatChange('bold')());

      expect(errorSpy).toHaveBeenCalled();
      expect(latestProps().format.bold).toBe(false);
    });

    it('should color the box and update the color in the format', async () => {
      await renderWithSelectedBox();

      await act(async () => latestProps().handleColorChange(null, testColorHex));

      expect(window.instance.Core.ContentEdit.setTextColor).toHaveBeenCalledWith(expect.anything(), testColorHex);
      expect(latestProps().format.color.toHexString()).toBe(testColorHex);
    });

    it('should log and keep the format color when applying a color fails', async () => {
      await renderWithSelectedBox();
      const colorBefore = latestProps().format.color;
      window.instance.Core.ContentEdit.setTextColor.mockImplementation(() => {
        throw new Error('failed');
      });

      await act(async () => latestProps().handleColorChange(null, testColorHex));

      expect(errorSpy).toHaveBeenCalled();
      expect(latestProps().format.color).toBe(colorBefore);
    });

    it('should send the selected box to the front', async () => {
      await renderWithSelectedBox();

      act(() => latestProps().handleZOrderChange('bringToFront'));

      expect(mockSendToFront).toHaveBeenCalledWith('box-1');
    });

    it('should log when changing the z-order fails', async () => {
      await renderWithSelectedBox();
      mockSendToFront.mockImplementation(() => {
        throw new Error('failed');
      });

      act(() => latestProps().handleZOrderChange('bringToFront'));

      expect(errorSpy).toHaveBeenCalled();
    });

    it('should add the active color to the custom colors', async () => {
      await renderWithSelectedBox();

      act(() => latestProps().addActiveColor());

      expect(latestProps().customColors).toHaveLength(1);
    });

    it('should keep the link button disabled and not open the link modal without an editor', async () => {
      await renderWithSelectedBox();

      expect(latestProps().disableLinkButton).toBe(true);
      await act(async () => latestProps().handleAddLinkToText());

      expect(selectors.isElementOpen(store.getState(), DataElements.LINK_MODAL)).toBe(false);
    });

    it('should open the link modal and prepare the selection when an editor is active', async () => {
      await renderWithSelectedBox();
      const editor = { insertHyperlink: jest.fn(), prepareHyperLinkSelection: jest.fn() };
      fireContentBoxEditStarted(editor);

      await act(async () => latestProps().handleAddLinkToText());
      const preventDefault = jest.fn();
      await act(async () => latestProps().handlePrepareAddLinkToText({ type: 'mousedown', preventDefault }));

      expect(selectors.isElementOpen(store.getState(), DataElements.LINK_MODAL)).toBe(true);
      expect(preventDefault).toHaveBeenCalled();
      expect(editor.prepareHyperLinkSelection).toHaveBeenCalled();
    });

    it('should not prevent default on touchstart and should log when link preparation fails', async () => {
      await renderWithSelectedBox();
      const editor = {
        insertHyperlink: jest.fn(),
        prepareHyperLinkSelection: jest.fn().mockRejectedValue(new Error('failed')),
      };
      fireContentBoxEditStarted(editor);
      const preventDefault = jest.fn();

      await act(async () => latestProps().handlePrepareAddLinkToText({ type: 'touchstart', preventDefault }));

      expect(preventDefault).not.toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalled();
    });

    it('should clear the editor when the content box edit ends', async () => {
      await renderWithSelectedBox();
      const editor = { insertHyperlink: jest.fn() };
      fireContentBoxEditStarted(editor);
      expect(selectors.getContentBoxEditor(store.getState())).toBe(editor);
      const endCall = mockAddEventListener.mock.calls.find(([eventName]) => eventName === 'contentBoxEditEnded');

      act(() => endCall[1]());

      expect(selectors.getContentBoxEditor(store.getState())).toBeNull();
    });

    async function fireSelectionChange(attributes) {
      fireContentBoxEditStarted({
        insertHyperlink: jest.fn(),
        getCachedTextAttributes: () => attributes,
      });
      const handlers = mockAddEventListener.mock.calls.filter(([name]) => name === 'contentEditSelectionChange');

      await act(async () => handlers[handlers.length - 1][1]());
    }

    it('should add a new font to the fonts and apply its color', async () => {
      await renderWithSelectedBox();
      expect(latestProps().fonts).toEqual(['Arial']);

      await fireSelectionChange({ fontColor: testColorHex, fontSize: 20, fontName: 'Courier', textAlign: 'right' });

      expect(latestProps().fonts).toEqual(['Arial', 'Courier']);
      expect(window.instance.Core.ContentEdit.setTextColor).toHaveBeenCalledWith(expect.anything(), testColorHex);
      expect(latestProps().textEditProperties).toEqual({ FontSize: 20, Font: 'Courier', TextAlign: 'right' });
      expect(latestProps().format).toMatchObject({
        fontName: 'Courier',
        fontSize: 20,
        textAlign: 'right',
        fontColor: testColorHex,
      });
      expect(latestProps().format.color.toHexString()).toBe(testColorHex);
    });

    it('should switch the panel to text mode when the selection changes while an image box is selected', async () => {
      render(
        <Provider store={store}>
          <TextEditingPanelContainer />
        </Provider>,
      );
      selectAnnotation({ ...createMockAnnotation('image-1'), getContentEditType: () => 'object' });
      await waitFor(() => expect(latestProps().imageSelectMode).toBe(true));
      expect(latestProps().contentSelectMode).toBe(false);

      await fireSelectionChange({ fontColor: testColorHex, fontSize: 20, fontName: 'Arial', textAlign: 'right' });

      expect(latestProps().contentSelectMode).toBe(true);
      expect(latestProps().imageSelectMode).toBe(false);
    });

    it('should leave the fonts and color unchanged when the selection uses a font already in the list', async () => {
      await renderWithSelectedBox();

      await fireSelectionChange({ fontColor: testColorHex, fontSize: 20, fontName: 'Arial', textAlign: 'right' });

      expect(latestProps().fonts).toEqual(['Arial']);
      expect(window.instance.Core.ContentEdit.setTextColor).not.toHaveBeenCalled();
      expect(latestProps().textEditProperties).toEqual({ FontSize: 20, Font: 'Arial', TextAlign: 'right' });
    });

    it('should do nothing when there is no active editor', async () => {
      await renderWithSelectedBox();
      const handlers = mockAddEventListener.mock.calls.filter(([name]) => name === 'contentEditSelectionChange');

      await act(async () => handlers[handlers.length - 1][1]());

      expect(latestProps().textEditProperties.Font).toBe('Arial');
      expect(latestProps().fonts).toEqual(['Arial']);
      expect(window.instance.Core.ContentEdit.setTextColor).not.toHaveBeenCalled();
    });

    it('should do nothing when content edit mode is off', async () => {
      await renderWithSelectedBox();
      mockIsInContentEditMode.mockReturnValue(false);

      await fireSelectionChange({ fontColor: testColorHex, fontSize: 20, fontName: 'Courier', textAlign: 'right' });

      expect(latestProps().textEditProperties.Font).toBe('Arial');
      expect(latestProps().fonts).toEqual(['Arial']);
      expect(window.instance.Core.ContentEdit.setTextColor).not.toHaveBeenCalled();
    });

    it('should log when reading the selection fails', async () => {
      await renderWithSelectedBox();
      fireContentBoxEditStarted({
        insertHyperlink: jest.fn(),
        getCachedTextAttributes: () => {
          throw new Error('failed');
        },
      });
      const handlers = mockAddEventListener.mock.calls.filter(([name]) => name === 'contentEditSelectionChange');

      await act(async () => handlers[handlers.length - 1][1]());

      expect(errorSpy).toHaveBeenCalled();
    });

    it('should not keep the previous box properties when a later fetch fails', async () => {
      await renderWithSelectedBox();
      expect(latestProps().textEditProperties.Font).toBe('Arial');
      mockGetContentBoxAttributes.mockRejectedValue(new Error('failed'));

      selectAnnotation(createMockAnnotation('box-2'));

      await waitFor(() => expect(latestProps().textEditProperties).toEqual({}));
      expect(latestProps().format).toEqual({});
    });

    it('should show the new box with empty properties when the attribute fetch fails', async () => {
      render(
        <Provider store={store}>
          <TextEditingPanelContainer />
        </Provider>,
      );
      mockGetContentBoxAttributes.mockRejectedValue(new Error('failed'));

      selectAnnotation(createMockAnnotation('box-1'));

      await waitFor(() => expect(errorSpy).toHaveBeenCalled());
      await waitFor(() => expect(latestProps().contentSelectMode).toBe(true));
      expect(latestProps().textEditProperties).toEqual({});
      expect(latestProps().format).toEqual({});
      expect(selectors.isElementOpen(store.getState(), 'textEditingPanel')).toBe(true);
    });
  });
});
