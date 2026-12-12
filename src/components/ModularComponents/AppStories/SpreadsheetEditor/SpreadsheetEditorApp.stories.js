import App from 'components/App';
import { createTemplate } from 'helpers/storybookHelper';
import findFocusableElements from 'helpers/findFocusableElements';
import { VIEWER_CONFIGURATIONS } from 'src/constants/customizationVariables';
import {
  defaultSpreadsheetEditorComponents,
  defaultSpreadsheetEditorHeaders,
  defaultSpreadsheetFlyoutMap
} from 'src/redux/spreadsheetEditorComponents';
import { within, expect, userEvent, waitFor } from 'storybook/test';
import initialState from 'src/redux/initialState';
import { getTranslatedText } from 'src/helpers/testTranslationHelper';
import DataElements from 'constants/dataElement';

export default {
  title: 'SpreadsheetEditor/App',
  component: App,
};

const editingModeTemplate = {
  uiConfiguration: VIEWER_CONFIGURATIONS.SPREADSHEET_EDITOR,
  headers: defaultSpreadsheetEditorHeaders,
  components: defaultSpreadsheetEditorComponents,
  flyoutMap: defaultSpreadsheetFlyoutMap,
  viewerRedux: {
    flyoutMap: {},
    openElements: {
      spreadsheetSwitcher: true,
    },
    disabledElements: {
      'newSpreadsheetButton': { disabled: false },
      'logoBar': { disabled: true },
      [DataElements.NOTE_MULTI_SELECT_MODE_BUTTON]: { disabled: true },
      [DataElements.NotesPanel.DefaultHeader.FILTER_ANNOTATION_BUTTON]: { disabled: true },
    },
    isSpreadsheetEditorModeEnabled: true,
    genericPanels: [{
      dataElement: 'searchPanel',
      render: 'searchPanel',
      location: 'right',
    }, {
      dataElement: 'spreadsheetEditorCommentPanel',
      render: 'notesPanel',
      location: 'right',
    }]
  },
  spreadsheetEditorRedux: {
    editMode: 'editing',
    cellProperties: {
      cellType: null,
      cellFormula: null,
      stringCellValue: null,
      topLeftRow: null,
      topLeftColumn: null,
      bottomRightRow: null,
      bottomRightColumn: null,
      canCopy: true,
      canPaste: true,
      canCut: true,
      styles: {
        verticalAlignment: null,
        horizontalAlignment: null,
        font: {
          fontFace: 'Arial',
          pointSize: 8,
          bold: false,
          italic: false,
          underline: false,
          strikeout: false,
        },
        formatType: null,
      }
    },
  },
};

export const EditingModeUI = createTemplate(editingModeTemplate);
EditingModeUI.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);

  const contentContainer = canvasElement.querySelector('.content');
  const documentContainer = canvas.getByRole('tabpanel');

  expect(documentContainer).toBeInTheDocument();
  const containerRect = documentContainer.getBoundingClientRect();
  const contentRect = contentContainer.getBoundingClientRect();
  const { bottomHeaders } = initialState.viewer.modularHeadersHeight;
  expect(containerRect.height + bottomHeaders).toEqual(contentRect.height);
};

export const EditingModeHeaderKeyboardNavigationTest = createTemplate(editingModeTemplate);
EditingModeHeaderKeyboardNavigationTest.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);

  await userEvent.tab();
  const menuButton = canvas.getByRole('button', { name: getTranslatedText('component.menuOverlay') });
  expect(menuButton).toHaveFocus();

  const editFileNameLabel = `${getTranslatedText('action.edit')} ${getTranslatedText('saveModal.fileName')}`;

  const topHeaderItems = [
    { role: 'textbox', name: getTranslatedText('action.zoomSet') },
    { role: 'button', name: getTranslatedText('option.settings.zoomOptions') },
    { role: 'button', name: getTranslatedText('action.zoomOut') },
    { role: 'button', name: getTranslatedText('action.zoomIn') },
    { role: 'button', name: new RegExp(editFileNameLabel) }, // regex for dynamic file name
  ];

  for (const item of topHeaderItems) {
    await userEvent.keyboard('{ArrowRight}');
    const headerItem = canvas.getByRole(item.role, { name: item.name });
    expect(headerItem).toHaveFocus();
  }

  // Which toolbar items sit in the header depends on the width of the canvas: items that do not fit move into the overflow menu.
  // So instead of a hard-coded list, walk the items the toolbar currently holds, found with the same helper the arrow key
  // navigation uses.
  const toolsHeader = await canvas.findByRole('toolbar', { name: DataElements.SPREADSHEET_EDITOR_TOOLS_HEADER });
  const getToolbarItems = () => findFocusableElements(toolsHeader);

  // The header first renders every item and then moves the ones that do not fit into the overflow menu, which takes a few
  // hundred milliseconds. There is no signal for when it is done, so wait until the number of items has stopped changing.
  // The time since the last change is used because waitFor also re-runs its callback on every DOM change.
  const LAYOUT_SETTLED_MS = 500;
  let lastItemCount = -1;
  let lastChangeAt = Date.now();
  await waitFor(() => {
    const itemCount = getToolbarItems().length;
    if (itemCount !== lastItemCount) {
      lastItemCount = itemCount;
      lastChangeAt = Date.now();
    }
    expect(Date.now() - lastChangeAt).toBeGreaterThanOrEqual(LAYOUT_SETTLED_MS);
  }, { interval: 100, timeout: 10000 });
  const toolbarItemCount = lastItemCount;
  expect(toolbarItemCount).toBeGreaterThan(1);

  // Focus the first toolbar item
  await userEvent.tab();
  expect(canvas.getByRole('button', { name: getTranslatedText('action.cut') })).toHaveFocus();
  expect(getToolbarItems()[0]).toHaveFocus();

  // Arrow through the rest
  for (let i = 1; i < toolbarItemCount; i++) {
    await userEvent.keyboard('{ArrowRight}');
    const items = getToolbarItems();
    expect(items).toHaveLength(toolbarItemCount);
    expect(items[i]).toHaveFocus();
  }

  await userEvent.keyboard('{Home}');
  expect(getToolbarItems()[0]).toHaveFocus();

  await userEvent.keyboard('{End}');
  const toolbarItems = getToolbarItems();
  expect(toolbarItems[toolbarItems.length - 1]).toHaveFocus();

  // Shift+Tab should return focus to the file name button
  await userEvent.tab({ shift: true });
  const fileNameButton = canvas.getByRole('button', { name: new RegExp(editFileNameLabel) });
  expect(fileNameButton).toHaveFocus();

  const searchToggle = canvas.getByRole('button', { name: getTranslatedText('component.searchPanel') });
  await userEvent.click(searchToggle);
  expect(searchToggle).toHaveFocus();
  const searchPanel = canvasElement.querySelector('[data-element="searchPanel"]');
  expect(searchPanel).toBeInTheDocument();

  const textInput = await canvas.findByRole('textbox', { name: getTranslatedText('message.searchDocumentPlaceholder') });
  expect(textInput).toBeInTheDocument();

  await userEvent.type(textInput, 'hello world');
  await expect(textInput).toHaveValue('hello world');
};

export const ViewOnlyUI = createTemplate({
  headers: defaultSpreadsheetEditorHeaders,
  uiConfiguration: VIEWER_CONFIGURATIONS.SPREADSHEET_EDITOR,
  components: defaultSpreadsheetEditorComponents,
  flyoutMap: defaultSpreadsheetFlyoutMap,
  viewerRedux: {
    uiConfiguration: VIEWER_CONFIGURATIONS.SPREADSHEET_EDITOR,
    disabledElements: {
      'spreadsheetEditorToolsHeader': { disabled: true },
      'newSpreadsheetButton': { disabled: true },
      'logoBar': { disabled: true },
    },
    openElements: {
      spreadsheetSwitcher: true,
    },
    isSpreadsheetEditorModeEnabled: true
  },
  spreadsheetEditorRedux: {
    editMode: 'viewOnly',
  },
});

export const MoreOptionsFlyoutTest = createTemplate(editingModeTemplate);
MoreOptionsFlyoutTest.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);

  const moreButton = await canvas.findByRole('button', { name: getTranslatedText('action.more') });
  if (!moreButton) {
    return;
  }

  await userEvent.click(moreButton);
  const insertImageButton = await canvas.findByRole('button', { name: getTranslatedText('spreadsheetEditor.insertImage') });
  expect(insertImageButton).toBeInTheDocument();
};

const commentPanelWithFormulaBarConfig = {
  ...editingModeTemplate,
  viewerRedux: {
    ...editingModeTemplate.viewerRedux,
    openElements: {
      ...editingModeTemplate.viewerRedux.openElements,
      [DataElements.FORMULA_BAR]: true,
      [DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL]: true,
    },
  },
};

export const SSECommentPanelHeightWithFormulaBar = createTemplate(commentPanelWithFormulaBarConfig);
SSECommentPanelHeightWithFormulaBar.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const appRootElement = canvasElement.querySelector('.App');
  const appComputedStyle = getComputedStyle(appRootElement);
  const topHeadersOffset = parseFloat(appComputedStyle.getPropertyValue('--panel-top-headers-height')) || 0;
  const formulaBarOffset = parseFloat(appComputedStyle.getPropertyValue('--panel-formula-bar-height')) || 0;
  const bottomHeadersOffset = parseFloat(appComputedStyle.getPropertyValue('--panel-bottom-headers-height')) || 0;

  expect(topHeadersOffset).toBeGreaterThan(0);
  expect(formulaBarOffset).toBeGreaterThan(0);
  expect(bottomHeadersOffset).toBeGreaterThan(0);
  expect(canvas.queryByRole('button', { name: getTranslatedText('component.filter') })).not.toBeInTheDocument();
  expect(canvas.queryByRole('button', { name: getTranslatedText('component.multiSelectButton') })).not.toBeInTheDocument();
};

const commentPanelFormulaBarDisabledConfig = {
  ...editingModeTemplate,
  viewerRedux: {
    ...editingModeTemplate.viewerRedux,
    openElements: {
      ...editingModeTemplate.viewerRedux.openElements,
      [DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL]: true,
    },
    disabledElements: {
      ...editingModeTemplate.viewerRedux.disabledElements,
      [DataElements.FORMULA_BAR]: { disabled: true },
    },
  },
};

export const SSECommentPanelHeightFormulaBarDisabled = createTemplate(commentPanelFormulaBarDisabledConfig);
SSECommentPanelHeightFormulaBarDisabled.play = async ({ canvasElement }) => {
  const appRootElement = canvasElement.querySelector('.App');
  const appComputedStyle = getComputedStyle(appRootElement);
  const topHeadersOffset = parseFloat(appComputedStyle.getPropertyValue('--panel-top-headers-height')) || 0;
  const formulaBarOffset = parseFloat(appComputedStyle.getPropertyValue('--panel-formula-bar-height')) || 0;
  const bottomHeadersOffset = parseFloat(appComputedStyle.getPropertyValue('--panel-bottom-headers-height')) || 0;

  expect(topHeadersOffset).toBeGreaterThan(0);
  expect(formulaBarOffset).toEqual(0);
  expect(bottomHeadersOffset).toBeGreaterThan(0);
};