import DataElements from 'constants/dataElement';

const PLACEMENT = {
  TOP: 'top',
  BOTTOM: 'bottom',
  LEFT: 'left',
  RIGHT: 'right',
};

const POSITION = {
  START: 'start',
  CENTER: 'center',
  END: 'end',
};

const JUSTIFY_CONTENT = {
  START: 'start',
  CENTER: 'center',
  END: 'end',
  SPACE_BETWEEN: 'space-between',
  SPACE_AROUND: 'space-around',
  SPACE_EVENLY: 'space-evenly',
};

const DIRECTION = {
  ROW: 'row',
  COLUMN: 'column',
};

const PANEL_LOCATION = {
  LEFT: 'left',
  RIGHT: 'right',
  START: 'start',
  END: 'end',
};

export const STYLE_TOGGLE_OPTIONS = {
  Bold: 'bold',
  Italic: 'italic',
  Underline: 'underline',
  Strikeout: 'strikeout',
};

const ITEM_TYPE = {
  MODULAR_HEADER: 'modularHeader',
  BUTTON: 'customButton',
  STATEFUL_BUTTON: 'statefulButton',
  GROUPED_ITEMS: 'groupedItems',
  RIBBON_ITEM: 'ribbonItem',
  DIVIDER: 'divider',
  TOGGLE_BUTTON: 'toggleButton',
  RIBBON_GROUP: 'ribbonGroup',
  TOOL_BUTTON: 'toolButton',
  TOOL_GROUP_TOGGLE_BUTTON: 'toolGroupToggleButton',
  ZOOM: 'zoom',
  FLYOUT: 'flyout',
  PAGE_CONTROLS: 'pageControls',
  PRESET_BUTTON: 'presetButton',
  VIEW_CONTROLS: 'viewControls',
  TABS_PANEL: 'tabPanel',
  SPREADSHEET_EDITOR_FILE_NAME: 'spreadsheetEditorFileName',
  OFFICE_EDITOR_FILE_NAME: 'officeEditorFileName',
  FONT_SIZE_DROPDOWN: 'fontSizeDropdown',
  FONT_FAMILY_DROPDOWN: 'fontFamilyDropdown',
  STYLE_PRESET_DROPDOWN: 'stylePresetDropdown',
  PAGE_NAVIGATION_BUTTON: 'pageNavigationButton',
  OFFICE_EDITOR_MARGIN_DROPDOWN: 'officeEditorMarginDropdown',
  OFFICE_EDITOR_COLUMN_DROPDOWN: 'officeEditorColumnDropdown',
  CREATE_TABLE_DROPDOWN: 'createTableDropdown',
  OFFICE_EDITOR_INSERT_IMAGE_BUTTON: 'officeEditorInsertImageButton',
  OFFICE_EDITOR_BREAK_DROPDOWN: 'officeEditorBreakDropdown',
  OFFICE_EDITOR_MODE_DROPDOWN: 'officeEditorModeDropdown',
  OFFICE_EDITOR_TOGGLE_NON_PRINTING_CHARACTERS_BUTTON: 'officeEditorToggleNonPrintingCharactersButton',
  LINE_SPACING_BUTTON: 'lineSpacingButton',
  ORDERED_LIST: 'orderedListButton',
  UNORDERED_LIST: 'unorderedListButton',
  LABEL: 'label',
  SPREADSHEET_EDITOR_MODE_DROPDOWN: 'spreadsheetEditorEditModeDropdown',
  CELL_BORDER_STYLE_DROPDOWN: 'cellBorderStyleDropdown',
  CUSTOM_ELEMENT: 'customElement',
  CELL_TEXT_COLOR: 'cellTextColor',
  CELL_BORDER_COLOR: 'cellBorderColor',
  CELL_BACKGROUND_COLOR: 'cellBackgroundColor',
  CELL_BORDERS: 'cellBorders',
};

const FLYOUT_ITEM_TYPES = {
  BUTTON: 'button',
  PRESET_BUTTON: 'presetButton',
  RIBBON_ITEM: 'ribbonItem',
  TOOL_BUTTON: 'toolButton',
  TOGGLE_BUTTON: 'toggleButton',
  TOOL_GROUP_TOGGLE_BUTTON: 'toolGroupToggleButton',
  ZOOM_OPTIONS_BUTTON: 'zoomOptionsButton',
  ZOOM_BUTTON: 'zoomButton',
  PAGE_NAVIGATION_INPUT: 'pageNavigationInput',
  PAGE_NAVIGATION_BUTTON: 'pageNavigationButton',
  UNDO_BUTTON: 'undoButton',
  REDO_BUTTON: 'redoButton',
  TAB_PANEL_ITEM: 'tabPanelItem',
  LABEL: 'label',
  DIVIDER: 'divider',
  LINE_SPACING_OPTIONS_BUTTON: 'lineHeightButton',
  LIST_TYPE_BUTTON: 'listTypeButton',
  FONT_SIZE_DROPDOWN: 'fontSizeDropdown',
  FONT_FAMILY_DROPDOWN: 'fontFamilyDropdown',
  STYLE_PRESET_DROPDOWN: 'stylePresetDropdown',
  OFFICE_EDITOR_MARGIN_DROPDOWN: 'officeEditorMarginDropdown',
  OFFICE_EDITOR_COLUMN_DROPDOWN: 'officeEditorColumnDropdown',
  OFFICE_EDITOR_BREAK_DROPDOWN: 'officeEditorBreakDropdown',
  OFFICE_EDITOR_MODE_DROPDOWN: 'officeEditorModeDropdown',
  OFFICE_EDITOR_FILE_NAME: 'officeEditorFileName',
  SPREADSHEET_EDITOR_MODE_DROPDOWN: 'spreadsheetEditorEditModeDropdown',
  CUSTOM_ELEMENT: 'customElement',
  STATEFUL_BUTTON: 'statefulButton',
  RIBBON_GROUP: 'ribbonGroup',
  GROUPED_ITEMS: 'groupedItems',
  CUSTOM_BUTTON: 'customButton',
  MODULAR_HEADER: 'modularHeader',
  FLYOUT: 'flyout',
  PAGE_CONTROLS: 'pageControls',
  ZOOM: 'zoom',
  VIEW_CONTROLS: 'viewControls',
  CELL_TEXT_COLOR: 'cellTextColor',
  CELL_BORDER_COLOR: 'cellBorderColor',
  CELL_BACKGROUND_COLOR: 'cellBackgroundColor',
};

const PREBUILT_FLYOUTS = [
  'ZoomFlyoutMenu',
  'pageControlsFlyout',
  'NoteStateFlyout',
  'MoreOptionsContextMenuFlyout',
  DataElements.PAGE_MANIPULATION,
  'NotePopupFlyout',
  DataElements.PAGE_MANIPULATION_FLYOUT_MULTI_SELECT,
  'CellBordersFlyout',
  'MultiSelectStylePanelFlyout',
];

const OVERFLOW_FLYOUTS = [
  'GroupedItemsFlyout',
  'RibbonOverflowFlyout',
  'RibbonGroupFlyout',
  'tabPanelOverflowFlyout',
];

const RESPONSIVE_ITEMS = [
  ITEM_TYPE.GROUPED_ITEMS,
  ITEM_TYPE.RIBBON_GROUP,
  ITEM_TYPE.ZOOM,
  ITEM_TYPE.PAGE_CONTROLS,
];

const BUTTON_TYPES = [
  ITEM_TYPE.BUTTON,
  ITEM_TYPE.STATEFUL_BUTTON,
  ITEM_TYPE.TOGGLE_BUTTON,
];

const OPACITY_MODES = {
  STATIC: 'static',
  DYANMIC: 'dynamic',
};

const OPACITY_LEVELS = {
  FULL: 'full',
  LOW: 'low',
  NONE: 'none',
};

const DEFAULT_STYLES = {
  PADDING: 8,
  WIDTH: 1,
  // eslint-disable-next-line no-restricted-syntax -- serialized default; exported modular component JSON must keep its original values
  BORDER_COLOR: 'var(--gray-5)',
  BORDER_STYLE: 'solid',
};

const CHANGE_DISPLAY_BUTTONS = {
  CONTINUOUS_PAGE_TRANSITION: 'continuousPageTransitionButton',
  DEFAULT_PAGE_TRANSITION: 'defaultPageTransitionButton',
  READER_PAGE_TRANSITION: 'readerPageTransitionButton',
  SINGLE_LAYOUT: 'singleLayoutButton',
  DOUBLE_LAYOUT: 'doubleLayoutButton',
  COVER_LAYOUT: 'coverLayoutButton',
};

const ROTATE_DOCUMENT_BUTTONS = {
  ROTATE_CLOCKWISE: 'rotateClockwiseButton',
  ROTATE_COUNTERCLOCKWISE: 'rotateCounterClockwiseButton',
};

/**
 * Contains string enums for preset button types.
 * @name UI.PRESET_BUTTON_TYPES
 * @property {string} UNDO {@link UI.Components.PresetButton.undoButton}.
 * @property {string} REDO {@link UI.Components.PresetButton.redoButton}.
 * @property {string} NEW_DOCUMENT {@link UI.Components.PresetButton.newDocumentButton}.
 * @property {string} FILE_PICKER {@link UI.Components.PresetButton.filePickerButton}.
 * @property {string} DOWNLOAD {@link UI.Components.PresetButton.downloadButton}.
 * @property {string} FULLSCREEN {@link UI.Components.PresetButton.fullscreenButton}.
 * @property {string} SAVE_AS {@link UI.Components.PresetButton.saveAsButton}.
 * @property {string} PRINT {@link UI.Components.PresetButton.printButton}.
 * @property {string} CREATE_PORTFOLIO {@link UI.Components.PresetButton.createPortfolioButton}.
 * @property {string} SETTINGS {@link UI.Components.PresetButton.settingsButton}.
 * @property {string} FORM_FIELD_EDIT {@link UI.Components.PresetButton.formFieldEditButton}.
 * @property {string} CONTENT_EDIT {@link UI.Components.PresetButton.contentEditButton}.
 * @property {string} INCREASE_INDENT {@link UI.Components.PresetButton.increaseIndentButton}.
 * @property {string} DECREASE_INDENT {@link UI.Components.PresetButton.decreaseIndentButton}.
 * @property {string} BOLD {@link UI.Components.PresetButton.boldButton}.
 * @property {string} ITALIC {@link UI.Components.PresetButton.italicButton}.
 * @property {string} UNDERLINE {@link UI.Components.PresetButton.underlineButton}.
 * @property {string} ALIGN_LEFT {@link UI.Components.PresetButton.alignLeftButton}.
 * @property {string} ALIGN_CENTER {@link UI.Components.PresetButton.alignCenterButton}.
 * @property {string} ALIGN_RIGHT {@link UI.Components.PresetButton.alignRightButton}.
 * @property {string} JUSTIFY_BOTH {@link UI.Components.PresetButton.justifyBothButton}.
 * @property {string} OE_COLOR_PICKER {@link UI.Components.PresetButton.officeEditorColorPicker}.
 * @property {string} OE_HIGHLIGHT_COLOR_PICKER {@link UI.Components.PresetButton.officeEditorHighlightColorPicker}.
 * @property {string} INSERT_IMAGE {@link UI.Components.PresetButton.insertImageButton}.
 * @property {string} OFFICE_EDITOR_TOGGLE_NON_PRINTING_CHARACTERS_BUTTON {@link UI.Components.PresetButton.officeEditorToggleNonPrintingCharactersButton}.
 * @property {string} CONTINUOUS_PAGE_TRANSITION {@link UI.Components.PresetButton.continuousPageTransitionButton}.
 * @property {string} DEFAULT_PAGE_TRANSITION {@link UI.Components.PresetButton.defaultPageTransitionButton}.
 * @property {string} READER_PAGE_TRANSITION {@link UI.Components.PresetButton.readerPageTransitionButton}.
 * @property {string} SINGLE_LAYOUT {@link UI.Components.PresetButton.singleLayoutButton}.
 * @property {string} DOUBLE_LAYOUT {@link UI.Components.PresetButton.doubleLayoutButton}.
 * @property {string} COVER_LAYOUT {@link UI.Components.PresetButton.coverLayoutButton}.
 * @property {string} ROTATE_CLOCKWISE {@link UI.Components.PresetButton.rotateClockwiseButton}.
 * @property {string} ROTATE_COUNTERCLOCKWISE {@link UI.Components.PresetButton.rotateCounterClockwiseButton}.
 * @property {string} TOGGLE_MULTI_VIEWER_MODE {@link UI.Components.PresetButton.toggleMultiViewerModeButton}.
 * @example
 * const undoButton = new UI.Components.PresetButton({ buttonType: UI.PRESET_BUTTON_TYPES.UNDO });
 */
const PRESET_BUTTON_TYPES = {
  UNDO: 'undoButton',
  REDO: 'redoButton',
  NEW_DOCUMENT: 'newDocumentButton',
  NEW_SPREADSHEET: 'newSpreadsheetButton',
  FILE_PICKER: 'filePickerButton',
  DOWNLOAD: 'downloadButton',
  FULLSCREEN: 'fullscreenButton',
  SAVE_AS: 'saveAsButton',
  PRINT: 'printButton',
  CREATE_PORTFOLIO: 'createPortfolioButton',
  SETTINGS: 'settingsButton',
  FORM_FIELD_EDIT: 'formFieldEditButton',
  CONTENT_EDIT: 'contentEditButton',
  TOGGLE_ACCESSIBILITY_MODE: 'toggleAccessibilityModeButton',
  RENAME: 'renameButton',
  INCREASE_INDENT: 'increaseIndentButton',
  DECREASE_INDENT: 'decreaseIndentButton',
  BOLD: 'boldButton',
  ITALIC: 'italicButton',
  UNDERLINE: 'underlineButton',
  STRIKETHROUGH: 'strikethroughButton',
  STRIKEOUT: 'strikeoutButton',
  ALIGN_LEFT: 'alignLeftButton',
  ALIGN_CENTER: 'alignCenterButton',
  ALIGN_RIGHT: 'alignRightButton',
  JUSTIFY_BOTH: 'justifyBothButton',
  ALIGN_TOP: 'alignTopButton',
  ALIGN_MIDDLE: 'alignMiddleButton',
  ALIGN_BOTTOM: 'alignBottomButton',
  TOGGLE_MULTI_VIEWER_MODE: 'toggleMultiViewerModeButton',

  ...CHANGE_DISPLAY_BUTTONS,
  ...ROTATE_DOCUMENT_BUTTONS,

  OE_COLOR_PICKER: 'officeEditorColorPicker',
  OE_HIGHLIGHT_COLOR_PICKER: 'officeEditorHighlightColorPicker',
  OE_TOGGLE_NON_PRINTING_CHARACTERS: 'officeEditorToggleNonPrintingCharactersButton',
  INSERT_IMAGE: 'insertImageButton',
  COMPARE: 'compareButton',
  PAGE_BREAK: 'pageBreakButton',

  CELL_DECORATOR_BOLD: 'cellDecoratorBold',
  CELL_DECORATOR_ITALIC: 'cellDecoratorItalic',
  CELL_DECORATOR_UNDERLINE: 'cellDecoratorUnderline',
  CELL_DECORATOR_STRIKEOUT: 'strikeoutButton',

  CELL_BACKGROUND_COLOR: 'cellBackgroundColor',

  // CELL TEXT ALIGNMENT
  CELL_ALIGN_LEFT: 'cellAlignLeft',
  CELL_ALIGN_CENTER: 'cellAlignCenter',
  CELL_ALIGN_RIGHT: 'cellAlignRight',
  // END TEXT ALIGNMENT

  CELL_MERGE_TOGGLE: 'cellMergeToggle',
  CELL_UNMERGE_TOGGLE: 'cellUnmergeToggle',

  CELL_FORMAT_CURRENCY: 'currencyFormat',
  CELL_FORMAT_PERCENT: 'percentFormat',
  CELL_FORMAT_DEC_DECIMAL: 'decreaseDecimalFormat',
  CELL_FORMAT_INC_DECIMAL: 'increaseDecimalFormat',

  // Cell Border Style
  CELL_BORDER_STYLE: 'cellBorderStyle',
  CELL_BORDER_ALL: 'All',
  CELL_BORDER_OUTSIDE: 'Outside',
  CELL_BORDER_INSIDE: 'Inside',
  CELL_BORDER_HORIZONTAL: 'Horizontal',
  CELL_BORDER_VERTICAL: 'Vertical',
  CELL_BORDER_TOP: 'Top',
  CELL_BORDER_BOTTOM: 'Bottom',
  CELL_BORDER_LEFT: 'Left',
  CELL_BORDER_RIGHT: 'Right',
  CELL_BORDER_NONE: 'None',

  CELL_COPY: 'cellCopy',
  CELL_PASTE: 'cellPaste',
  CELL_CUT: 'cellCut',

  SPREADSHEET_EDITOR_INSERT_IMAGE_BUTTON: 'spreadsheetEditorInsertImageButton'
};

const PRESET_BUTTONS_MODAL_TOGGLES = [
  PRESET_BUTTON_TYPES.PRINT,
  PRESET_BUTTON_TYPES.SAVE_AS,
  PRESET_BUTTON_TYPES.CREATE_PORTFOLIO,
  PRESET_BUTTON_TYPES.SETTINGS,
];

const ITEM_RENDER_PREFIXES = {
  STYLE_PANEL: 'stylePanel',
  RUBBER_STAMP_PANEL: 'rubberStampPanel',
  SIGNATURE_LIST_PANEL: 'signatureListPanel',
};

const DEFAULT_GAP = 12;
const FLYOUT_BOUNDARY_PADDING = 5;
const FLYOUT_MAX_HEIGHT_PADDING = 10;

const VIEWER_CONFIGURATIONS = {
  DEFAULT: 'default',
  DOCX_EDITOR: 'docxEditor',
  SPREADSHEET_EDITOR: 'spreadsheetEditor',
};

const VALID_DOCX_EXTENSIONS = ['docx', 'doc'];
const VALID_SPREADSHEET_EXTENSIONS = ['xlsx', 'xls', 'csv'];

const CELL_ADJUSTMENT_BUTTONS = {
  INSERT_COLUMN_LEFT: 'insertColumnLeft',
  INSERT_COLUMN_RIGHT: 'insertColumnRight',
  INSERT_ROW_TOP: 'insertRowTop',
  INSERT_ROW_BOTTOM: 'insertRowBottom',
  INSERT_COLUMN_SHIFT_DOWN: 'insertColumnShiftDown',
  INSERT_COLUMN_SHIFT_RIGHT: 'insertColumnShiftRight',
  DELETE_COLUMN: 'deleteColumn',
  DELETE_ROW: 'deleteRow',
  DELETE_COLUMN_SHIFT_UP: 'deleteColumnShiftUp',
  DELETE_COLUMN_SHIFT_LEFT: 'deleteColumnShiftLeft'
};

const CELL_ADJUSTMENT_FLYOUT_ITEMS = [
  CELL_ADJUSTMENT_BUTTONS.INSERT_COLUMN_LEFT,
  CELL_ADJUSTMENT_BUTTONS.INSERT_COLUMN_RIGHT,
  CELL_ADJUSTMENT_BUTTONS.INSERT_ROW_TOP,
  CELL_ADJUSTMENT_BUTTONS.INSERT_ROW_BOTTOM,
  // CELL_ADJUSTMENT_BUTTONS.INSERT_COLUMN_SHIFT_DOWN,
  // CELL_ADJUSTMENT_BUTTONS.INSERT_COLUMN_SHIFT_RIGHT,
  'divider',
  CELL_ADJUSTMENT_BUTTONS.DELETE_COLUMN,
  CELL_ADJUSTMENT_BUTTONS.DELETE_ROW,
  // CELL_ADJUSTMENT_BUTTONS.DELETE_COLUMN_SHIFT_UP,
  // CELL_ADJUSTMENT_BUTTONS.DELETE_COLUMN_SHIFT_LEFT

];

const CELL_TEXT_WRAP_BUTTONS = {
  WRAP: 'wrap',
  CLIP: 'clip',
  OVERFLOW: 'overflow',
};

const CELL_TEXT_WRAP_FLYOUT_ITEMS = [
  CELL_TEXT_WRAP_BUTTONS.WRAP,
  CELL_TEXT_WRAP_BUTTONS.CLIP,
  CELL_TEXT_WRAP_BUTTONS.OVERFLOW,
];

const CELL_SORT_BUTTONS = {
  ASCENDING: 'sortAscending',
  DESCENDING: 'sortDescending',
};

const CELL_SORT_FLYOUT_ITEMS = [
  CELL_SORT_BUTTONS.ASCENDING,
  CELL_SORT_BUTTONS.DESCENDING,
];

const CELL_BORDER_BUTTONS = {
  'None': 'alwaysShow',
  'All':  'showForMultipleCells',
  'Top': 'alwaysShow',
  'Left': 'alwaysShow',
  'Right': 'alwaysShow',
  'Bottom':  'alwaysShow',
  'Outside': 'alwaysShow',
  'Inside': 'showForMultipleCells',
  'Vertical':  'showForMultipleCells',
  'Horizontal':  'showForMultipleCells',
};

const CELL_FORMAT_BUTTONS = [
  { label: 'automaticFormat' },
  { label: 'plainTextFormat', icon: 'icon-tool-text-free-text' },
  'divider',
  { label: 'increaseDecimalFormat' },
  { label: 'decreaseDecimalFormat' },
  'divider',
  { label: 'numberFormat', desc: '1,000.12' },
  { label: 'percentFormat', desc: '10.12%' },
  'divider',
  { label: 'accountingFormat', desc: '$(1,000.12)' },
  { label: 'financialFormat', icon: 'ic-calculator', desc: '(1,000.12)' },
  { label: 'currencyFormat', icon: 'ic-dollar-circle', desc: '$1,000.12' },
  { label: 'currencyRoundedFormat', icon: 'ic-dollar-circle-rounded', desc: '$1,000' },
  'divider',
  { label: 'calendarFormat', desc: '9/26/2008' },
  { label: 'clockHourFormat', desc: '3:59:00PM' },
  { label: 'calendarTimeFormat', desc: '9/26/2008 15:29:00' },
];

export {
  PLACEMENT,
  POSITION,
  JUSTIFY_CONTENT,
  DIRECTION,
  ITEM_TYPE,
  PREBUILT_FLYOUTS,
  OVERFLOW_FLYOUTS,
  DEFAULT_GAP,
  FLYOUT_BOUNDARY_PADDING,
  FLYOUT_MAX_HEIGHT_PADDING,
  OPACITY_LEVELS,
  OPACITY_MODES,
  RESPONSIVE_ITEMS,
  DEFAULT_STYLES,
  PRESET_BUTTON_TYPES,
  BUTTON_TYPES,
  FLYOUT_ITEM_TYPES,
  PRESET_BUTTONS_MODAL_TOGGLES,
  ITEM_RENDER_PREFIXES,
  VIEWER_CONFIGURATIONS,
  CELL_ADJUSTMENT_FLYOUT_ITEMS,
  CELL_BORDER_BUTTONS,
  CELL_FORMAT_BUTTONS,
  VALID_DOCX_EXTENSIONS,
  VALID_SPREADSHEET_EXTENSIONS,
  CELL_ADJUSTMENT_BUTTONS,
  PANEL_LOCATION,
  CELL_TEXT_WRAP_FLYOUT_ITEMS,
  CELL_SORT_BUTTONS,
  CELL_SORT_FLYOUT_ITEMS,
  CHANGE_DISPLAY_BUTTONS,
  ROTATE_DOCUMENT_BUTTONS,
};