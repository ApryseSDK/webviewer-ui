import core from 'core';
import { createInstanceScopedState } from 'core/documentViewers';
import { createWrappedCore } from 'hooks/useCore/useCore';
import getHashParameters from 'helpers/getHashParameters';
import { getLeftPanelDataElements } from 'helpers/isDataElementPanel';
import actions from 'actions';
import selectors from 'selectors';
import { workerTypes } from 'constants/types';
import { PRIORITY_ONE, PRIORITY_TWO, PRIORITY_THREE } from 'constants/actionPriority';
import { print } from 'helpers/print';
import outlineUtils from 'helpers/OutlineUtils';
import getCurrentT from 'helpers/getCurrentT';
import hotkeys from 'hotkeys-js';
import { defaultHotkeysScope, getHotkeysManager } from 'helpers/hotkeysManager';
import { ShortcutKeys, Shortcuts } from 'helpers/hotkeysUtils';
import { getInstanceNode } from 'helpers/getRootNode';
import { isOfficeEditorMode } from 'helpers/officeEditor';
import isSpreadsheetEditorMode from 'src/helpers/spreadsheetEditor/isSpreadsheetEditorMode';
import DataElements from 'constants/dataElement';
import { panelNames } from 'constants/panel';
import { getPortfolioFiles } from 'helpers/portfolio';
import {
  OFFICE_EDITOR_SCOPE,
  OfficeEditorEditMode,
  EditingStreamType,
  ELEMENTS_TO_DISABLE_IN_OFFICE_EDITOR,
  ELEMENTS_TO_ENABLE_IN_OFFICE_EDITOR,
  EDIT_OPERATION_SOURCE,
} from 'constants/officeEditor';
import {
  SPREADSHEET_EDITOR_SCOPE,
  ELEMENTS_TO_DISABLE_IN_SPREADSHEET_EDITOR,
  SpreadsheetEditorEditMode
} from 'src/constants/spreadsheetEditor';
import normalizeInitialEditMode from 'helpers/normalizeInitialEditMode';
import { VIEWER_CONFIGURATIONS } from 'constants/customizationVariables';
import getDefaultPageLabels from 'helpers/getDefaultPageLabels';

// Left panel setting to restore when leaving the Office Editor, kept per instance.
const notesInLeftPanelState = createInstanceScopedState(() => ({ value: getHashParameters('notesInLeftPanel', false) }));

// Pending showProgressModal setTimeout id, kept per instance so it can be cleared on teardown.
const progressModalTimeoutState = createInstanceScopedState(() => ({ id: null }));

export default (store, documentViewerKey) => async () => {
  const { dispatch } = store;
  // init zoom level value in redux
  dispatch(actions.setZoom(core.getZoom(documentViewerKey), documentViewerKey));
  dispatch(actions.setThumbnailSelectingPages(false));
  dispatch(actions.setDocumentLoaded(true, documentViewerKey));
};

export const enableRedactionElements = (dispatch) => () => {
  // redaction button starts hidden. when the user first loads a document, check HashParams the first time
  core.enableRedaction(getHashParameters('enableRedaction', false) || core.isCreateRedactionEnabled());
  // if redaction is already enabled for some reason (i.e. calling instance.enableRedaction() before loading a doc), keep it enabled

  if (core.isCreateRedactionEnabled()) {
    dispatch(actions.enableElement('redactionToolGroupButton', PRIORITY_ONE));
    dispatch(actions.enableElement('pageRedactionToolGroupButton', PRIORITY_ONE));
  } else {
    dispatch(actions.disableElement('redactionToolGroupButton', PRIORITY_TWO));
    dispatch(actions.disableElement('pageRedactionToolGroupButton', PRIORITY_TWO));
  }
};

export const addPageLabelsToRedux = (store, documentViewerKey) => async () => {
  const { dispatch, getState } = store;
  const core = createWrappedCore(documentViewerKey);
  const docViewer = core.getDocumentViewer(documentViewerKey);
  if (core.isFullPDFEnabled()) {
    const PDFNet = window.Core.PDFNet;
    let isDocumentClosed = false;
    const documentUnloadedHandler = () => {
      isDocumentClosed = true;
    };
    const createPageRenderPromise = (resolved = false) => {
      const promiseCapability = {};
      promiseCapability.promise = new Promise((resolve, reject) => {
        promiseCapability.resolve = resolve;
        promiseCapability.reject = reject;
        resolved && resolve();
      });
      return promiseCapability;
    };
    let pageRenderPromiseCapability = createPageRenderPromise(true);
    docViewer.addEventListener('beginRendering', () => pageRenderPromiseCapability = createPageRenderPromise());
    docViewer.addEventListener('finishedRendering', () => pageRenderPromiseCapability.resolve());

    const checkIfDocumentClosed = () => {
      if (isDocumentClosed) {
        docViewer.removeEventListener('documentUnloaded', documentUnloadedHandler);
        throw new Error('setPageLabels is cancelled because the document got closed.');
      }
    };

    docViewer.addEventListener('documentUnloaded', documentUnloadedHandler, { 'once': true });
    checkIfDocumentClosed();
    const pdfDoc = await docViewer.getDocument().getPDFDoc();
    if (!pdfDoc) {
      return;
    }

    PDFNet.initialize().then(async () => {
      let totalPageCount;
      const pageLabels = [];
      const getPageCount = async () => {
        try {
          checkIfDocumentClosed();
          totalPageCount = await pdfDoc.getPageCount();
          const displayedPageCount = core.getTotalPages(documentViewerKey);
          if (totalPageCount !== displayedPageCount) {
            const errorLoadingDocument = getCurrentT()('message.errorLoadingDocument', {
              totalPageCount,
              displayedPageCount
            });
            dispatch(actions.showErrorMessage(errorLoadingDocument));
            throw new Error(`pdfDoc.getPageCount() returns ${totalPageCount} and this does not match with documentViewer.getPageCount() which returns ${displayedPageCount}.`);
          }
        } catch (e) {
          console.warn(e);
        }
      };
      await pageRenderPromiseCapability.promise;
      await PDFNet.runWithCleanup(getPageCount);

      const fetchAndValidatePageLabel = async (pageNumber) => {
        try {
          checkIfDocumentClosed();
          const pageLabel = await pdfDoc.getPageLabel(pageNumber);
          checkIfDocumentClosed();
          if (!(await pageLabel.isValid())) {
            return false;
          }
          const label = await pageLabel.getLabelTitle(pageNumber);
          pageLabels.push(label.length > 0 ? label : pageNumber.toString());
          return true;
        } catch (e) {
          console.warn(e);
          return false;
        }
      };

      for (let i = 1; i <= totalPageCount; i++) {
        await pageRenderPromiseCapability.promise;
        const isPageLabelValid = await PDFNet.runWithCleanup(() => fetchAndValidatePageLabel(i));
        if (!isPageLabelValid) {
          return;
        }
      }

      checkIfDocumentClosed();
      const defaultPageLabels = getDefaultPageLabels(totalPageCount);
      const newPageLabels = selectors.getPageLabels(getState(), documentViewerKey);
      if (newPageLabels.every((newLabel, index) => newLabel === defaultPageLabels[index])) {
        dispatch(actions.setPageLabels(pageLabels, documentViewerKey));
      }
    });
  }
};

export const handlePasswordModal = (dispatch, documentViewerKey) => () => {
  const docViewer = core.getDocumentViewer(documentViewerKey);
  const documentCompletePromise = docViewer.getDocument()?.getDocumentCompletePromise();
  documentCompletePromise?.then(() => {
    dispatch(actions.closeElement(DataElements.PASSWORD_MODAL));
  });
};

export const showProgressModal = (dispatch, viewerInstanceId) => () => {
  dispatch(actions.setLoadingProgress(1));
  // set timeout so that progress modal can show progress bar properly
  const timeoutState = progressModalTimeoutState.get(viewerInstanceId);
  clearTimeout(timeoutState.id);
  timeoutState.id = setTimeout(() => {
    dispatch(actions.closeElement(DataElements.PROGRESS_MODAL));
    dispatch(actions.resetLoadingProgress());
  }, 300);
};

// Clears a pending showProgressModal timeout so it can't dispatch into a torn-down instance.
export const clearProgressModalTimeout = (viewerInstanceId) => {
  clearTimeout(progressModalTimeoutState.get(viewerInstanceId).id);
};

export const setPrintHandler = (store, documentViewerKey) => () => {
  const { dispatch, getState } = store;
  const docViewer = core.getDocumentViewer(documentViewerKey);
  docViewer
    .getAnnotationManager()
    .getFieldManager()
    .setPrintHandler(() => {
      print(
        dispatch,
        selectors.useClientSidePrint(getState()),
        selectors.isEmbedPrintSupported(getState()),
        selectors.getSortStrategy(getState()),
        selectors.getColorMap(getState()),
        { documentViewerKey }
      );
    });
};

export const toggleAnnotations = () => () => {
  if (getHashParameters('a', false)) {
    core.getDocumentViewers().forEach((documentViewer) => {
      if (!documentViewer.getDocument() || !isOfficeEditorMode()) {
        documentViewer.enableAnnotations();
      }
    });
  } else {
    core.getDocumentViewers().forEach((documentViewer) => documentViewer.disableAnnotations());
  }
};

export const setServerProperties = () => () => {
  getInstanceNode().instance.UI.loadedFromServer = false;
  getInstanceNode().instance.UI.serverFailed = false;
};

export const checkDocumentForTools = (dispatch, documentViewerKey) => () => {
  const doc = core.getDocument(documentViewerKey);
  if (!doc) {
    return;
  }
  const docType = doc.getType();
  if (docType === workerTypes.PDF || (docType === workerTypes.WEBVIEWER_SERVER && !doc.isWebViewerServerDocument())) {
    dispatch(actions.enableElement('cropToolButton', PRIORITY_ONE));
    dispatch(actions.enableElement('cropAndRemoveRadioButton', PRIORITY_ONE));
    dispatch(actions.enableElement('contentEditButton', PRIORITY_ONE));
    dispatch(actions.enableElement('addParagraphToolGroupButton', PRIORITY_ONE));
  } else if (docType === workerTypes.IMAGE) {
    dispatch(actions.enableElement('cropToolButton', PRIORITY_ONE));
    dispatch(actions.enableElement('cropAndRemoveRadioButton', PRIORITY_ONE));
    dispatch(actions.disableElement('contentEditButton', PRIORITY_ONE));
    dispatch(actions.disableElement('addParagraphToolGroupButton', PRIORITY_ONE));
  } else {
    dispatch(actions.disableElement('cropToolButton', PRIORITY_ONE));
    dispatch(actions.disableElement('cropAndRemoveRadioButton', PRIORITY_ONE));
    dispatch(actions.disableElement('contentEditButton', PRIORITY_ONE));
    dispatch(actions.disableElement('addParagraphToolGroupButton', PRIORITY_ONE));
  }
};

export const updateOutlines = (dispatch, documentViewerKey) => () => {
  const doc = core.getDocument(documentViewerKey);
  const updateOutlinesInRedux = () => {
    core.getOutlines(
      (outlines, documentViewerKey) => {
        dispatch(actions.setOutlines(outlines, documentViewerKey));
      },
      documentViewerKey,
    );
  };
  doc.addEventListener('bookmarksUpdated', updateOutlinesInRedux);
  outlineUtils.setDoc(doc, documentViewerKey);
};

export const setNextActivePanelDueToEmptyCurrentPanel = (currentActivePanel, store) => {
  const { dispatch } = store;
  const state = store.getState();
  const { customizableUI } = state.featureFlags;
  let activeLeftPanel;

  if (customizableUI) {
    activeLeftPanel = selectors.getActiveTabInPanel(state, panelNames.TABS);
  } else {
    activeLeftPanel = selectors.getActiveLeftPanel(state);
  }

  if (activeLeftPanel === currentActivePanel) {
    // set the active left panel to another one that's not disabled so that users don't see a blank left panel
    const nextActivePanel = getLeftPanelDataElements(state).find(
      (dataElement) => !selectors.isElementDisabled(state, dataElement),
    );
    if (customizableUI) {
      dispatch(actions.setActiveTabInPanel(nextActivePanel, panelNames.TABS));
    } else {
      dispatch(actions.setActiveLeftPanel(nextActivePanel));
    }
  }
};

export const updatePortfolio = (store, documentViewerKey) => async () => {
  const { dispatch } = store;
  const core = createWrappedCore(documentViewerKey);
  const portfolio = await getPortfolioFiles(core);
  dispatch(actions.setPortfolio(portfolio, documentViewerKey));
  if (portfolio.length === 0) {
    setNextActivePanelDueToEmptyCurrentPanel(DataElements.PORTFOLIO_PANEL, store);
  }
};

export const setupCompositionInput = (documentViewerKey) => async () => {
  const docViewer = core.getDocumentViewer(documentViewerKey);
  const enableCompositionInput = getHashParameters('enableCompositionInput', false);
  if (enableCompositionInput) {
    try {
      await docViewer.enableCompositionInputAsync();
    } catch (e) {
      console.error('Failed to enable composition input', e);
    }
  }
};

export const syncDisplayModeMultiviewer = (documentViewerKey) => () => {
  // Multiple independent Web Component instances can register multiple DocumentViewers, but display mode syncing should only happen for true MultiViewer mode.
  if (!core.getMultiViewerModeActive()) {
    return;
  }

  const sourceDocumentViewerKey = documentViewerKey === 1 ? 2 : 1;
  if (!core.hasDocumentViewer(documentViewerKey) || !core.hasDocumentViewer(sourceDocumentViewerKey)) {
    return;
  }

  core.setDisplayMode(core.getDisplayMode(sourceDocumentViewerKey), documentViewerKey);
};

export const configureEditorMode = (store, documentViewerKey) => () => {
  const hotkeysManager = getHotkeysManager(store);
  const { getState, dispatch } = store;
  const getInstanceId = () => selectors.getInstanceId(getState());
  const doc = core.getDocument(documentViewerKey);
  if (!doc) {
    return;
  }
  const contentSelectTool = core.getTool('OfficeEditorContentSelect');

  const swapUIConfiguration = (newUIConfiguration) => {
    const currentUIConfiguration = selectors.getUIConfiguration(getState());
    if (currentUIConfiguration === newUIConfiguration) {
      return;
    }
    dispatch(actions.stashComponents(currentUIConfiguration));
    dispatch(actions.restoreComponents(newUIConfiguration));
  };

  const updateOfficeEditorEditMode = (editMode) => {
    dispatch(actions.setOfficeEditorEditMode(editMode));
    if (editMode === OfficeEditorEditMode.VIEW_ONLY || editMode === OfficeEditorEditMode.PREVIEW) {
      dispatch(actions.disableElement(DataElements.OFFICE_EDITOR_TOOLS_HEADER, PRIORITY_TWO));
      dispatch(actions.disableElements([DataElements.CONTEXT_MENU_POPUP, DataElements.NOTE_MULTI_SELECT_MODE_BUTTON, DataElements.SEARCH_PANEL_REPLACE_CONTAINER], PRIORITY_TWO));
    } else {
      dispatch(actions.enableElement(DataElements.OFFICE_EDITOR_TOOLS_HEADER, PRIORITY_TWO));
      dispatch(actions.enableElements([DataElements.CONTEXT_MENU_POPUP, DataElements.NOTE_MULTI_SELECT_MODE_BUTTON, DataElements.SEARCH_PANEL_REPLACE_CONTAINER], PRIORITY_TWO));
    }
    if (editMode === OfficeEditorEditMode.REVIEWING || editMode === OfficeEditorEditMode.PREVIEW) {
      dispatch(actions.openElement(DataElements.OFFICE_EDITOR_REVIEW_PANEL));
    } else {
      dispatch(actions.closeElement(DataElements.OFFICE_EDITOR_REVIEW_PANEL));
    }
  };

  const updateOfficeEditorActiveStream = (stream) => {
    dispatch(actions.setOfficeEditorActiveStream(stream));
  };

  const configureOfficeEditorMode = () => {
    const isOfficeEditorHeaderEnabled = (store) => selectors.getIsOfficeEditorHeaderEnabled(store.getState());
    if (!isOfficeEditorHeaderEnabled(store)) {
      swapUIConfiguration(VIEWER_CONFIGURATIONS.DOCX_EDITOR);
      dispatch(actions.setIsOfficeEditorHeaderEnabled(true));
      dispatch(actions.disableSpreadsheetEditorMode());
      dispatch(actions.setUIConfiguration(VIEWER_CONFIGURATIONS.DOCX_EDITOR));
    }
    dispatch(actions.setIsOfficeEditorMode(true));
    dispatch(actions.enableElements(
      ELEMENTS_TO_ENABLE_IN_OFFICE_EDITOR,
      PRIORITY_TWO,
    ));
    dispatch(actions.disableElements(
      ELEMENTS_TO_DISABLE_IN_OFFICE_EDITOR,
      PRIORITY_TWO, // To allow customers to still enable these elements with PRIORITY_THREE
    ));
    hotkeys.unbind('*', OFFICE_EDITOR_SCOPE);
    hotkeys.setScope(OFFICE_EDITOR_SCOPE);
    const searchShortcutKeys = ShortcutKeys[Shortcuts.SEARCH];
    hotkeys(
      searchShortcutKeys,
      OFFICE_EDITOR_SCOPE,
      hotkeysManager.keyHandlerMap[searchShortcutKeys],
    );
    const setHeaderFocusShortcutKeys = ShortcutKeys[Shortcuts.SET_HEADER_FOCUS];
    hotkeys(
      setHeaderFocusShortcutKeys,
      OFFICE_EDITOR_SCOPE,
      hotkeysManager.keyHandlerMap[setHeaderFocusShortcutKeys],
    );
    const officeEditorOptions = getHashParameters('officeEditorOptions', '{}');
    let onLoadEditMode = JSON.parse(officeEditorOptions).initialEditMode || OfficeEditorEditMode.EDITING;
    if (!Object.values(OfficeEditorEditMode).includes(onLoadEditMode)) {
      console.warn(`Invalid initialEditMode parameter: ${onLoadEditMode}. Default to Editing mode.`);
      onLoadEditMode = OfficeEditorEditMode.EDITING;
    }
    doc.getOfficeEditor().setEditMode(onLoadEditMode);
    updateOfficeEditorEditMode(onLoadEditMode);
    doc.addEventListener('editModeUpdated', updateOfficeEditorEditMode);
    updateOfficeEditorActiveStream(EditingStreamType.BODY);
    contentSelectTool.addEventListener('activeStreamChanged', updateOfficeEditorActiveStream);
    doc.addEventListener('editOperationStarted', ({ source }) => {
      switch (source) {
        case EDIT_OPERATION_SOURCE.HEADER_FOOTER:
          core.getOfficeEditor().setEditMode('viewOnly');
          break;
        case EDIT_OPERATION_SOURCE.REPLACE:
          dispatch(actions.setOfficeEditorIsReplaceInProgress(true));
          break;
        default:
          break;
      }
      dispatch(actions.openElement('loadingModal'));
    });
    doc.addEventListener('editOperationEnded', ({ source }) => {
      switch (source) {
        case EDIT_OPERATION_SOURCE.HEADER_FOOTER:
          core.getOfficeEditor().setEditMode('editing');
          break;
        case EDIT_OPERATION_SOURCE.REPLACE:
          dispatch(actions.setOfficeEditorIsReplaceInProgress(false));
          break;
        default:
          break;
      }
      dispatch(actions.closeElement('loadingModal'));
    });
    // Setting zoom to 100% later here to avoid mouse clicks from becoming offset.
    core.zoomTo(1, 0, 0);
    notesInLeftPanelState.get(getInstanceId()).value = selectors.getNotesInLeftPanel(getState());
    dispatch(actions.setNotesInLeftPanel(true));
    dispatch(actions.setClearSearchOnPanelClose(true));
  };

  const configureSpreadsheetEditorMode = () => {
    const spreadsheetEditorManager = core.getDocumentViewer(documentViewerKey)?.getSpreadsheetEditorManager?.();
    const runtimeSpreadsheetEditorMode = spreadsheetEditorManager?.getEditMode?.();
    const currentSpreadsheetEditorMode = selectors.getSpreadsheetEditorEditMode(getState());
    const onLoadEditMode = normalizeInitialEditMode(
      runtimeSpreadsheetEditorMode || currentSpreadsheetEditorMode,
      Object.values(SpreadsheetEditorEditMode),
      SpreadsheetEditorEditMode.EDITING,
      SpreadsheetEditorEditMode.EDITING,
    );
    dispatch(actions.setIsOfficeEditorHeaderEnabled(false));
    dispatch(actions.setSpreadsheetEditorEditMode(onLoadEditMode));
    if (onLoadEditMode === SpreadsheetEditorEditMode.VIEW_ONLY) {
      dispatch(
        actions.disableElements(
          [DataElements.SEARCH_PANEL_REPLACE_CONTAINER],
          PRIORITY_THREE
        )
      );
    } else {
      dispatch(
        actions.enableElements(
          [DataElements.SEARCH_PANEL_REPLACE_CONTAINER],
          PRIORITY_THREE
        )
      );
    }
    swapUIConfiguration(VIEWER_CONFIGURATIONS.SPREADSHEET_EDITOR);
    dispatch(actions.disableElements(
      ELEMENTS_TO_DISABLE_IN_SPREADSHEET_EDITOR,
    ));
    dispatch(actions.enableElement(DataElements.INLINE_COMMENT_POPUP, PRIORITY_TWO));
    hotkeys.unbind('*', SPREADSHEET_EDITOR_SCOPE);
    hotkeys.setScope(SPREADSHEET_EDITOR_SCOPE);
    dispatch(actions.enableSpreadsheetEditorMode());
    dispatch(actions.setUIConfiguration(VIEWER_CONFIGURATIONS.SPREADSHEET_EDITOR));
  };

  const configureDefaultPDFMode = () => {
    swapUIConfiguration(VIEWER_CONFIGURATIONS.DEFAULT);
    dispatch(actions.setUIConfiguration(VIEWER_CONFIGURATIONS.DEFAULT));
    dispatch(actions.disableSpreadsheetEditorMode());

    const panels = selectors.getGenericPanels(getState());
    dispatch(actions.setGenericPanels(panels));

    doc.removeEventListener('editModeUpdated', updateOfficeEditorEditMode);
    contentSelectTool.removeEventListener('activeStreamChanged', updateOfficeEditorActiveStream);

    hotkeys.setScope(defaultHotkeysScope);
    dispatch(actions.setNotesInLeftPanel(notesInLeftPanelState.get(getInstanceId()).value));
    dispatch(actions.setIsOfficeEditorHeaderEnabled(false));
  };

  if (isOfficeEditorMode()) {
    configureOfficeEditorMode();
  } else if (isSpreadsheetEditorMode()) {
    configureSpreadsheetEditorMode();
  } else {
    configureDefaultPDFMode();
  }
};

export const shouldDisableLayersPanel = (doc) => {
  const documentIsWebViewerServerDocument = doc.isWebViewerServerDocument();
  const documentTypeIsWebViewerServer = doc.getType() === workerTypes.WEBVIEWER_SERVER;
  return documentIsWebViewerServerDocument && documentTypeIsWebViewerServer;
};

export const initializeLayersVisibility = (store, documentViewerKey) => () => {
  const { dispatch } = store;
  const docViewer = core.getDocumentViewer(documentViewerKey);
  const doc = docViewer.getDocument();

  if (shouldDisableLayersPanel(doc)) {
    dispatch(actions.disableElement(DataElements.LAYERS_PANEL_BUTTON, PRIORITY_THREE));
    dispatch(actions.disableElement(DataElements.LAYERS_PANEL, PRIORITY_THREE));
  }
};
