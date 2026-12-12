import { defaultModularHeaders, defaultModularComponents } from 'src/redux/modularComponents';
import { ITEM_TYPE, PRESET_BUTTON_TYPES } from 'constants/customizationVariables';
import DataElements from 'constants/dataElement';
import { addDataElementFromKey } from 'helpers/modularComponentsHelper';

const mockHeadersNormalizedRaw = {
  'default-top-header': {
    placement: 'top',
    grow: 0,
    gap: 12,
    position: 'start',
    'float': false,
    stroke: true,
    dimension: {
      paddingTop: 8,
      paddingBottom: 8,
      borderWidth: 1
    },
    style: {},
    items: [
      'groupedLeftHeaderButtons',
      'default-ribbon-group',
      'searchPanelToggle',
      'notesPanelToggle',
    ]
  },
  'tools-header': {
    ...defaultModularHeaders['tools-header'],
  },
  'bottomHeader-23ds': {
    placement: 'bottom',
    grow: 0,
    gap: 12,
    position: 'center',
    'float': true,
    stroke: true,
    dimension: {
      paddingTop: 8,
      paddingBottom: 8,
      borderWidth: 1
    },
    style: {
      background: 'var(--mock-app-panel-background)',
      padding: '8px',
      borderStyle: 'solid',
      borderWidth: 1,
      borderColor: 'var(--mock-app-panel-border)'
    },
    items: [
      'page-controls-container'
    ]
  }
};

const mockModularComponentsRaw = {
  filePickerButton: {
    title: 'action.openFile',
    label: 'action.openFile',
    icon: 'icon-header-file-picker-line',
    type: ITEM_TYPE.PRESET_BUTTON,
    buttonType: PRESET_BUTTON_TYPES.FILE_PICKER,
  },
  downloadButton: {
    title: 'action.download',
    label: 'action.download',
    icon: 'icon-download',
    type: ITEM_TYPE.PRESET_BUTTON,
    buttonType: PRESET_BUTTON_TYPES.DOWNLOAD,
  },
  saveAsButton: {
    title: 'saveModal.saveAs',
    label: 'saveModal.saveAs',
    icon: 'icon-save',
    type: ITEM_TYPE.PRESET_BUTTON,
    buttonType: PRESET_BUTTON_TYPES.SAVE_AS,
  },
  printButton: {
    title: 'action.print',
    label: 'action.print',
    icon: 'icon-header-print-line',
    type: ITEM_TYPE.PRESET_BUTTON,
    buttonType: PRESET_BUTTON_TYPES.PRINT,
  },
  createPortfolioButton: {
    title: 'portfolio.createPDFPortfolio',
    label: 'portfolio.createPDFPortfolio',
    icon: 'icon-pdf-portfolio',
    type: ITEM_TYPE.PRESET_BUTTON,
    buttonType: PRESET_BUTTON_TYPES.CREATE_PORTFOLIO,
  },
  settingsButton: {
    title: 'option.settings.settings',
    label: 'option.settings.settings',
    icon: 'icon-header-settings-line',
    type: ITEM_TYPE.PRESET_BUTTON,
    buttonType: PRESET_BUTTON_TYPES.SETTINGS,
  },
  'divider-0.1': {
    type: 'divider'
  },
  'divider-0.2': {
    type: 'divider'
  },
  'divider-0.3': {
    type: 'divider'
  },
  'divider-0.4': {
    type: 'divider'
  },
  'divider-0.5': {
    type: 'divider'
  },
  'divider-0.6': {
    type: 'divider'
  },
  'leftPanelButton': {
    ...defaultModularComponents['leftPanelButton']
  },
  'view-controls': {
    ...defaultModularComponents['view-controls']
  },
  'zoom-container': {
    ...defaultModularComponents['zoom-container'],
  },
  'panToolButton': {
    ...defaultModularComponents['panToolButton']
  },
  'annotationEditToolButton': {
    ...defaultModularComponents['annotationEditToolButton']
  },
  'menuButton': {
    ...defaultModularComponents['menuButton'],
  },
  groupedLeftHeaderButtons: {
    ...defaultModularComponents.groupedLeftHeaderButtons,
  },
  'toolbarGroup-View': {
    ...defaultModularComponents['toolbarGroup-View']
  },
  'toolbarGroup-Annotate': {
    ...defaultModularComponents['toolbarGroup-Annotate']
  },
  'toolbarGroup-Shapes': {
    ...defaultModularComponents['toolbarGroup-Shapes']
  },
  'toolbarGroup-Insert': {
    ...defaultModularComponents['toolbarGroup-Insert']
  },
  'toolbarGroup-Redact': {
    ...defaultModularComponents['toolbarGroup-Redact']
  },
  'toolbarGroup-Measure': {
    ...defaultModularComponents['toolbarGroup-Measure']
  },
  'toolbarGroup-Edit': {
    ...defaultModularComponents['toolbarGroup-Edit']
  },
  'toolbarGroup-FillAndSign': {
    ...defaultModularComponents['toolbarGroup-FillAndSign']
  },
  'toolbarGroup-Forms': {
    title: 'Forms',
    type: 'ribbonItem',
    label: 'Forms',
    groupedItems: ['defaultAnnotationUtilities'],
    toolbarGroup: 'toolbarGroup-Forms'
  },
  'default-ribbon-group': {
    items: [
      'toolbarGroup-View',
      'toolbarGroup-Annotate',
      'toolbarGroup-Shapes',
      'toolbarGroup-Insert',
      'toolbarGroup-Measure',
      'toolbarGroup-Redact',
      'toolbarGroup-Edit',
      'toolbarGroup-FillAndSign'
    ],
    type: 'ribbonGroup',
    justifyContent: 'start',
    grow: 2,
    gap: 12,
    alwaysVisible: false,
    style: {}
  },
  searchPanelToggle: {
    ...defaultModularComponents.searchPanelToggle,
  },
  notesPanelToggle: {
    ...defaultModularComponents.notesPanelToggle,
  },
  underlineToolButton: {
    ...defaultModularComponents.underlineToolButton,
  },
  highlightToolButton: {
    ...defaultModularComponents.highlightToolButton,
  },
  rectangleToolButton: {
    ...defaultModularComponents.rectangleToolButton,
  },
  freeTextToolButton: {
    ...defaultModularComponents.freeTextToolButton,
  },
  squigglyToolButton: {
    ...defaultModularComponents.squigglyToolButton,
  },
  strikeoutToolButton: {
    ...defaultModularComponents.strikeoutToolButton,
  },
  'divider-0.12046025247094039': {
    type: 'divider'
  },
  stylePanelToggle: {
    title: 'stylePanel.headings.styles',
    type: 'toggleButton',
    img: 'icon-style-panel-toggle',
    toggleElement: 'stylePanel'
  },
  'divider-0.3460871740070717': {
    type: 'divider'
  },
  undoButton: {
    ...defaultModularComponents.undoButton
  },
  redoButton: {
    ...defaultModularComponents.redoButton
  },
  eraserToolButton: {
    ...defaultModularComponents.eraserToolButton
  },
  defaultAnnotationUtilities: {
    items: [
      'divider-0.12046025247094039',
      'stylePanelToggle',
      'divider-0.3460871740070717',
      'undoButton',
      'redoButton',
      'eraserToolButton'
    ],
    type: 'groupedItems',
    grow: 0,
    gap: 12,
    alwaysVisible: false,
    style: {}
  },
  annotateGroupedItems: {
    items: [
      'underlineToolButton',
      'highlightToolButton',
      'rectangleToolButton',
      'freeTextToolButton',
      'squigglyToolButton',
      'strikeoutToolButton',
      'defaultAnnotationUtilities'
    ],
    type: 'groupedItems',
    justifyContent: 'center',
    grow: 0,
    gap: 12,
    alwaysVisible: false,
    style: {}
  },
  freeHandToolButton: {
    ...defaultModularComponents.freeHandToolButton
  },
  freeHandHighlightToolButton: {
    ...defaultModularComponents.freeHandHighlightToolButton
  },
  lineToolButton: {
    ...defaultModularComponents.lineToolButton
  },
  polylineToolButton: {
    ...defaultModularComponents.polylineToolButton
  },
  arrowToolButton: {
    ...defaultModularComponents.arrowToolButton
  },
  arcToolButton: {
    ...defaultModularComponents.arcToolButton
  },
  ellipseToolButton: {
    ...defaultModularComponents.ellipseToolButton
  },
  polygonToolButton: {
    ...defaultModularComponents.polygonToolButton
  },
  cloudToolButton: {
    ...defaultModularComponents.cloudToolButton
  },
  shapesGroupedItems: {
    items: [
      'rectangleToolButton',
      'freeHandToolButton',
      'freeHandHighlightToolButton',
      'lineToolButton',
      'polylineToolButton',
      'arrowToolButton',
      'arcToolButton',
      'ellipseToolButton',
      'polygonToolButton',
      'cloudToolButton',
      'defaultAnnotationUtilities'
    ],
    type: 'groupedItems',
    grow: 0,
    gap: 12,
    alwaysVisible: false,
    style: {}
  },
  rubberStampToolButton: {
    ...defaultModularComponents.rubberStampToolButton,
  },
  signatureCreateToolButton: {
    ...defaultModularComponents.signatureCreateToolButton,
  },
  insertGroupedItems: {
    items: [
      'rubberStampToolButton',
      'signatureCreateToolButton',
      'undoButton',
      'redoButton',
      'eraserToolButton'
    ],
    type: 'groupedItems',
    grow: 0,
    gap: 12,
    alwaysVisible: false,
    style: {}
  },
  redactionToolButton: {
    ...defaultModularComponents.redactionToolButton,
  },
  panel2Button: {
    type: 'toggleButton',
    img: 'icon-redact-panel',
    toggleElement: 'redactionPanel'
  },
  redactionGroupedItems: {
    items: [
      'redactionToolButton',
      'panel2Button',
      'defaultAnnotationUtilities'
    ],
    type: 'groupedItems',
    grow: 0,
    gap: 12,
    alwaysVisible: false,
    style: {}
  },
  distanceMeasurementToolButton: {
    ...defaultModularComponents.distanceMeasurementToolButton,
  },
  arcMeasurementToolButton: {
    ...defaultModularComponents.arcMeasurementToolButton,
  },
  perimeterMeasurementToolButton: {
    ...defaultModularComponents.perimeterMeasurementToolButton,
  },
  areaMeasurementToolButton: {
    ...defaultModularComponents.areaMeasurementToolButton,
  },
  ellipseMeasurementToolButton: {
    ...defaultModularComponents.ellipseMeasurementToolButton,
  },
  rectangularAreaMeasurementToolButton: {
    ...defaultModularComponents.rectangularAreaMeasurementToolButton,
  },
  countMeasurementToolButton: {
    ...defaultModularComponents.countMeasurementToolButton,
  },
  cloudyRectangularAreaMeasurementToolButton: {
    type: 'toolButton',
    toolName: 'AnnotationCreateCloudyRectangularAreaMeasurement'
  },
  measureGroupedItems: {
    items: [
      'distanceMeasurementToolButton',
      'arcMeasurementToolButton',
      'perimeterMeasurementToolButton',
      'areaMeasurementToolButton',
      'ellipseMeasurementToolButton',
      'rectangularAreaMeasurementToolButton',
      'cloudyRectangularAreaMeasurementToolButton',
      'countMeasurementToolButton',
      'defaultAnnotationUtilities'
    ],
    type: 'groupedItems',
    grow: 0,
    gap: 12,
    alwaysVisible: false,
    style: {}
  },
  cropToolButton: {
    ...defaultModularComponents.cropToolButton,
  },
  editGroupedItems: {
    items: [
      'cropToolButton',
      'undoButton',
      'redoButton',
      'eraserToolButton'
    ],
    type: 'groupedItems',
    grow: 0,
    gap: 12,
    alwaysVisible: false,
    style: {}
  },
  fillAndSignGroupedItems: {
    items: [
      'rubberStampToolButton',
      'defaultAnnotationUtilities'
    ],
    type: 'groupedItems',
    grow: 0,
    gap: 12,
    alwaysVisible: false,
    style: {}
  },
  'page-controls-container': {
    type: 'pageControls'
  },
  'grouped-item': {
    items: ['button1', 'button2']
  },
  'group1': {
    items: ['button8', 'button9'],
  },
};

const mockLeftHeaderRaw = {
  'modularComponents': {
    'printButton': {
      'buttonType': 'printButton',
      'title': 'action.print',
      'label': 'action.print',
      'icon': 'icon-header-print-line',
      'hidden': false,
      'type': 'presetButton',
    },
    'highlightToolButton': {
      'type': 'toolButton',
      'toolName': 'AnnotationCreateTextHighlight',
    },
    'underlineToolButton': {
      'type': 'toolButton',
      'toolName': 'AnnotationCreateTextUnderline',
    },
    'strikeoutToolButton': {
      'type': 'toolButton',
      'toolName': 'AnnotationCreateTextStrikeout',
    },
    'rectangleToolButton': {
      'type': 'toolButton',
      'toolName': 'AnnotationCreateRectangle',
    },
    'ellipseToolButton': {
      'type': 'toolButton',
      'toolName': 'AnnotationCreateEllipse',
    },
    'arcToolButton': {
      'type': 'toolButton',
      'toolName': 'AnnotationCreateArc',
    },
    'annotateToolsGroupedItems': {
      'items': ['highlightToolButton', 'underlineToolButton', 'strikeoutToolButton'],
      'type': 'groupedItems',
      'justifyContent': 'center',
      'grow': 0,
      'gap': 12,
      'alwaysVisible': false,
    },
    'shapesToolsGroupedItems': {
      'items': ['rectangleToolButton', 'ellipseToolButton', 'arcToolButton'],
      'type': 'groupedItems',
      'grow': 0,
      'gap': 12,
      'alwaysVisible': false,
    },
    'toolbarGroup-View': {
      'title': 'View',
      'type': 'ribbonItem',
      'label': 'View',
      'groupedItems': [],
      'toolbarGroup': 'toolbarGroup-View',
    },
    'toolbarGroup-Annotate': {
      'title': 'Annotate',
      'type': 'ribbonItem',
      'label': 'Annotate',
      'groupedItems': ['annotateToolsGroupedItems'],
      'toolbarGroup': 'toolbarGroup-Annotate',
    },
    'toolbarGroup-Shapes': {
      'title': 'Shapes',
      'type': 'ribbonItem',
      'label': 'Shapes',
      'groupedItems': ['shapesToolsGroupedItems'],
      'toolbarGroup': 'toolbarGroup-Shapes',
    },
    'default-ribbon-group': {
      'items': ['toolbarGroup-View', 'toolbarGroup-Annotate', 'toolbarGroup-Shapes'],
      'type': 'ribbonGroup',
      'justifyContent': 'start',
      'grow': 2,
      'gap': 12,
      'alwaysVisible': false,
    },
  },
  'modularHeaders': {
    'default-left-header': {
      'placement': 'left',
      'grow': 0,
      'gap': 12,
      'position': 'start',
      'float': false,
      'stroke': true,
      'dimension': {
        'paddingTop': 8,
        'paddingBottom': 8,
        'borderWidth': 1,
      },
      'style': {},
      'items': ['printButton', 'default-ribbon-group'],
    },
    'tools-header': {
      'placement': 'top',
      'justifyContent': 'center',
      'grow': 0,
      'gap': 12,
      'position': 'end',
      'float': false,
      'stroke': true,
      'dimension': {
        'paddingTop': 8,
        'paddingBottom': 8,
        'borderWidth': 1,
      },
      'style': {},
      'items': ['annotateToolsGroupedItems', 'shapesToolsGroupedItems'],
    },
  },
  'panels': {},
  'flyouts': {},
};

export const uiWithCustomElements = {
  'modularComponents': {
    'customElement1': {
      'title': 'Test',
      'disabled': false,
      'type': 'customElement',
      'render': 'customElement1Render',
      'renderArguments': ['Test Args'],
    },
    'customPanelToggleButton': {
      'title': 'Test Panel',
      'label': 'Test Panel',
      'type': 'toggleButton',
      'img': 'icon-header-sidebar-line',
      'toggleElement': 'customPanel',
    },
    continuousPageTransitionButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.CONTINUOUS_PAGE_TRANSITION,
    },
    defaultPageTransitionButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.DEFAULT_PAGE_TRANSITION,
    },
    readerPageTransitionButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.READER_PAGE_TRANSITION,
      disabled: true,
    },
    rotateClockwiseButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.ROTATE_CLOCKWISE,
    },
    rotateCounterClockwiseButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.ROTATE_COUNTERCLOCKWISE,
    },
    singleLayoutButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.SINGLE_LAYOUT,
    },
    doubleLayoutButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.DOUBLE_LAYOUT,
    },
    coverLayoutButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.COVER_LAYOUT,
    },
    toggleCompareModeButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.TOGGLE_MULTI_VIEWER_MODE,
    },
    [DataElements.FULLSCREEN_BUTTON]: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.FULLSCREEN,
    },
    [PRESET_BUTTON_TYPES.TOGGLE_ACCESSIBILITY_MODE]: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.TOGGLE_ACCESSIBILITY_MODE,
    },
  },
  'modularHeaders': {
    'default-top-header': {
      'placement': 'top',
      'grow': 0,
      'gap': 12,
      'position': 'start',
      'float': false,
      'stroke': true,
      'dimension': {
        'paddingTop': 8,
        'paddingBottom': 8,
        'borderWidth': 1,
      },
      'style': {},
      'items': ['customElement1', 'customPanelToggleButton'],
    },
  },
  'panels': {
    'customPanel': {
      'render': 'customPanelRender',
      'location': 'start',
    },
  },
  'flyouts': {
    viewControlsFlyout: {
      className: 'ViewControlsFlyout',
      items: [
        'continuousPageTransitionButton',
        'defaultPageTransitionButton',
        'readerPageTransitionButton',
        'divider',
        'rotateClockwiseButton',
        'rotateCounterClockwiseButton',
        'divider',
        'singleLayoutButton',
        'doubleLayoutButton',
        'coverLayoutButton',
        'toggleCompareModeButton',
        'divider',
        'fullscreenButton',
        'divider',
        'toggleAccessibilityModeButton'
      ]
    }
  },
  'popups': {
    [DataElements.ANNOTATION_POPUP]: [
      { dataElement: DataElements.VIEW_FILE_BUTTON },
      { dataElement: DataElements.COMMENT_BUTTON },
      { dataElement: DataElements.STYLE_EDIT_BUTTON },
    ],
    [DataElements.TEXT_POPUP]: [
      { dataElement: DataElements.COPY_TEXT_BUTTON },
      { dataElement: DataElements.TEXT_HIGHLIGHT_TOOL_BUTTON },
      { dataElement: DataElements.TEXT_UNDERLINE_TOOL_BUTTON },
    ],
    [DataElements.CONTEXT_MENU_POPUP]: [
      { dataElement: DataElements.PAN_TOOL_BUTTON },
      { dataElement: DataElements.STICKY_TOOL_BUTTON },
    ],
  },
};


export const uiWithCustomElementsFunctions = {
  customElement1Render: (args) => {
    const element = document.createElement('div');
    element.style.backgroundColor = 'darkgrey';
    element.style.color = 'white';
    element.style.textWrap = 'nowrap';
    element.style.textAlign = 'center';
    element.innerText = args;
    return element;
  },
  customPanelRender: () => {
    const div = document.createElement('div');
    div.innerHTML = 'My custom panel';
    return div;
  },
};

export const uiWithCustomStyleAndClass = {
  'modularComponents': {
    'leftPanelButton': {
      'title': 'component.leftPanel',
      'type': 'toggleButton',
      'img': 'icon-header-sidebar-line',
      'toggleElement': 'tabPanel',
      'style': {
        'border': '3px solid green',
        'borderRadius': '8px',
      },
    },
    'panToolButton': {
      'type': 'toolButton',
      'toolName': 'Pan',
      'style': {
        'border': '2px solid hotpink',
        'borderRadius': '20px',
        'width': '32px',
        'height': '32px',
      },
      'className': 'my-new-class-for-tools',
    },
    'toolbarGroup-Annotate': {
      'title': 'Annotate',
      'type': 'ribbonItem',
      'className': 'annotate-ribbon',
      'style': {
        'border': '2px dotted blue',
      },
      'label': 'Annotate',
      'groupedItems': ['annotateGroupedItems'],
      'toolbarGroup': 'toolbarGroup-Annotate',
    },
    'default-ribbon-group': {
      'items': ['toolbarGroup-Annotate'],
      'type': 'ribbonGroup',
      'justifyContent': 'start',
      'grow': 2,
      'gap': 12,
      'alwaysVisible': false,
    },
    continuousPageTransitionButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.CONTINUOUS_PAGE_TRANSITION,
    },
    defaultPageTransitionButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.DEFAULT_PAGE_TRANSITION,
    },
    readerPageTransitionButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.READER_PAGE_TRANSITION,
      disabled: true,
    },
    rotateClockwiseButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.ROTATE_CLOCKWISE,
    },
    rotateCounterClockwiseButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.ROTATE_COUNTERCLOCKWISE,
    },
    singleLayoutButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.SINGLE_LAYOUT,
    },
    doubleLayoutButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.DOUBLE_LAYOUT,
    },
    coverLayoutButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.COVER_LAYOUT,
    },
    toggleCompareModeButton: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.TOGGLE_MULTI_VIEWER_MODE,
    },
    [DataElements.FULLSCREEN_BUTTON]: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.FULLSCREEN,
    },
    [PRESET_BUTTON_TYPES.TOGGLE_ACCESSIBILITY_MODE]: {
      type: ITEM_TYPE.PRESET_BUTTON,
      buttonType: PRESET_BUTTON_TYPES.TOGGLE_ACCESSIBILITY_MODE,
    },
  },
  'modularHeaders': {
    'default-top-header': {
      'placement': 'top',
      'grow': 0,
      'gap': 12,
      'position': 'start',
      'float': false,
      'stroke': true,
      'dimension': {
        'paddingTop': 8,
        'paddingBottom': 8,
        'borderWidth': 1,
      },
      'style': {},
      'items': ['leftPanelButton', 'default-ribbon-group', 'panToolButton'],
    },
  },
  'panels': {},
  'flyouts': {
    viewControlsFlyout: {
      className: 'ViewControlsFlyout',
      items: [
        'continuousPageTransitionButton',
        'defaultPageTransitionButton',
        'readerPageTransitionButton',
        'divider',
        'rotateClockwiseButton',
        'rotateCounterClockwiseButton',
        'divider',
        'singleLayoutButton',
        'doubleLayoutButton',
        'coverLayoutButton',
        'toggleCompareModeButton',
        'divider',
        'fullscreenButton',
        'divider',
        'toggleAccessibilityModeButton',
      ],
    },
  },
  'popups': {
    [DataElements.ANNOTATION_POPUP]: [
      { dataElement: DataElements.VIEW_FILE_BUTTON },
      { dataElement: DataElements.COMMENT_BUTTON },
      { dataElement: DataElements.STYLE_EDIT_BUTTON },
    ],
    [DataElements.TEXT_POPUP]: [
      { dataElement: DataElements.COPY_TEXT_BUTTON },
      { dataElement: DataElements.TEXT_HIGHLIGHT_TOOL_BUTTON },
      { dataElement: DataElements.TEXT_UNDERLINE_TOOL_BUTTON },
    ],
    [DataElements.CONTEXT_MENU_POPUP]: [
      { dataElement: DataElements.PAN_TOOL_BUTTON },
      { dataElement: DataElements.STICKY_TOOL_BUTTON },
    ],
  },
};

export const mockHeadersNormalized = addDataElementFromKey(mockHeadersNormalizedRaw);
export const mockModularComponents = addDataElementFromKey(mockModularComponentsRaw);

const applyDataElementToNestedMaps = (config) => {
  const result = { ...config };
  if (result.modularComponents) {
    result.modularComponents = addDataElementFromKey(result.modularComponents);
  }
  if (result.modularHeaders) {
    result.modularHeaders = addDataElementFromKey(result.modularHeaders);
  }
  return result;
};

export const mockLeftHeader = applyDataElementToNestedMaps(mockLeftHeaderRaw);
