import React, { Suspense } from 'react';
import { Provider } from 'react-redux';
import OutlinesPanel from './OutlinesPanel';
import core from 'core';
import { getDefaultOutlines , createOutlines } from '../Outline/Outline.stories';
import { mockHeadersNormalized, mockModularComponents } from '../ModularComponents/AppStories/mockAppState';
import initialState from 'src/redux/initialState';
import { configureStore } from '@reduxjs/toolkit';
import rootReducer from 'reducers/rootReducer';
import { setItemToFlyoutStore } from 'helpers/itemToFlyoutHelper';
import { workerTypes } from '../../constants/types';
import { within, userEvent, expect, waitFor } from 'storybook/test';
import { getTranslatedText } from 'src/helpers/testTranslationHelper';
import Panel from 'components/Panel';
import MobilePanelWrapper from 'components/ModularComponents/MobilePanelWrapper';
import { tinyViewportStoryParameters, tinyViewportStoryGlobals } from 'helpers/storybookParams';
import { expectScrolledIntoFullView } from 'src/helpers/storybookAssertions.test-helper';

export default {
  title: 'Components/OutlinesPanel',
  component: OutlinesPanel,
};

core.isFullPDFEnabled = () => true;

const MockApp = ({ initialState, width, height, mobilePanelWrapper = false }) => {
  const store = configureStore({
    reducer: rootReducer(),
    preloadedState: initialState,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware({
      serializableCheck: false,
      thunk: true,
      immutableCheck: false,
    })
  });
  setItemToFlyoutStore(store);
  const outlinesPanel = (
    <Panel dataElement="outlinesPanel" location="left">
      <OutlinesPanel isTest/>
    </Panel>
  );
  return (
    <Provider store={store}>
      {mobilePanelWrapper ? <MobilePanelWrapper>{outlinesPanel}</MobilePanelWrapper> : outlinesPanel}
    </Provider>
  );
};

const Template = (args) => {
  const argsX = args || {};
  const initialStateX = argsX.initialState || {};
  const argsViewer = initialStateX.viewer || {};
  const argsDocument = initialStateX.document || {};

  core.getDocumentViewer = () => ({
    getDocument: () => ({
      getType: () => workerTypes.PDF,
      getBookmarks: async () => null,
    }),
  });

  const stateWithHeaders = {
    ...initialState,
    viewer: {
      ...initialState.viewer,
      disabledElements: {
        logoBar: { disabled: true },
      },
      customElementOverrides: {},
      isOutlineEditingEnabled: true,
      pageLabels: { 1: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] },
      flyoutMap: {
      },
      activeFlyout: 'bookmarkOutlineFlyout',
      openElements: {
        outlinesPanel: true,
        'bookmarkOutlineFlyout': true,
      },
      panelWidths: {
        ...initialState.viewer.panelWidths,
        outlinesPanel: 330,
      },
      sortStrategy: 'position',
      isInDesktopOnlyMode: true,
      modularHeaders: {},
      activeToolName: args.activeToolName || 'AnnotationCreateTextUnderline',
      ...argsViewer,
    },
    document: {
      outlines: { 1: getDefaultOutlines() },
      ...argsDocument,
    },
    featureFlags: {
      customizableUI: true,
    },
  };

  return <Suspense fallback={<div>Loading...</div>}><MockApp initialState={stateWithHeaders} width={args.width} height={args.height} mobilePanelWrapper={args.mobilePanelWrapper}/></Suspense>;
};

function createTemplate({
  width = '100%',
  height = '100%',
  headers = mockHeadersNormalized,
  components = mockModularComponents,
  activeCustomRibbon = 'toolbarGroup-Annotate',
  activeToolName,
  initialState = {},
  mobilePanelWrapper = false,
} = {}) {
  const template = Template.bind({});
  template.args = { headers, components, width, height, activeCustomRibbon, activeToolName, initialState, mobilePanelWrapper };
  template.parameters = { layout: 'fullscreen' };
  return template;
}

export const Editable = createTemplate({
  initialState: {}
});
export const NonEditable = createTemplate({
  initialState: {
    viewer: {
      isOutlineEditingEnabled: false,
    },
  }
});
export const Expanded = createTemplate({
  initialState: {
    viewer: {
      autoExpandOutlines: true,
    },
  }
});
export const NoOutlines = createTemplate({
  initialState: {
    document: {
      outlines: { 1: [] },
    },
  }
});

export const LoadingOutlines = createTemplate({
  initialState: {
    document: {
      outlines: { 1: null },
    }
  }
});

export const AddingOutline = createTemplate({
  initialState: {
    document: {
      outlines: { 1: [] },
    }
  }
});
AddingOutline.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const addOutlinesLabel = `${getTranslatedText('action.add')} ${getTranslatedText('component.outlinesPanel')}`;
  await canvas.findByRole('button', { name: new RegExp(addOutlinesLabel) });
  const addOutlinesButton = canvas.getByRole('button', { name: addOutlinesLabel });
  userEvent.click(addOutlinesButton);
};

const MAX_OUTLINES = 100;

export const ManyNestedOutlinesPanel = createTemplate({
  initialState: {
    document: {
      outlines: { 1: createOutlines([
        ...Array.from({ length: MAX_OUTLINES }, (_, i) => {
          const rootNum = i + 1;
          return {
            name: `Root ${rootNum}`,
            children: [
              {
                name: `Section ${rootNum}.1`,
                children: [
                  {
                    name: `Subsection ${rootNum}.1.1`,
                    children: [
                      { name: `Subsubsection ${rootNum}.1.1.1`, children: [] },
                      { name: `Subsubsection ${rootNum}.1.1.2`, children: [] },
                    ],
                  },
                  {
                    name: `Subsection ${rootNum}.1.2`,
                    children: [],
                  },
                ],
              },
              {
                name: `Section ${rootNum}.2`,
                children: [
                  { name: `Subsection ${rootNum}.2.1`, children: [] },
                ],
              },
            ],
          };
        })
      ]) },
    },
    viewer: {
      outlinesStateMap: { 1: {} },
    }
  }
});

ManyNestedOutlinesPanel.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const expandLabel = getTranslatedText('action.expand');

  // Open all of root 1 (all nested levels)
  const scroller = canvasElement.querySelector('[data-testid="virtuoso-scroller"]');
  const clickExpand = async (name) => {
    const button = await canvas.findByRole('button', { name: `${expandLabel} ${name}` });
    await userEvent.click(button);
  };
  await clickExpand('Root 1');
  await clickExpand('Section 1.1');
  await clickExpand('Subsection 1.1.1');
  await clickExpand('Section 1.2');

  const SCROLL_INCREMENT = 200;

  // Scroll down by SCROLL_INCREMENT increments MAX_OUTLINES times
  for (let i = 0; i < MAX_OUTLINES; i++) {
    scroller.scrollTop += SCROLL_INCREMENT;
    await new Promise(requestAnimationFrame);
  }

  await canvas.findByText(`Root ${MAX_OUTLINES}`);

  // Scroll back up to root 1
  scroller.scrollTop = 0;
  await new Promise(requestAnimationFrame);

  // Ensure all nested outlines in root 1 are present
  await canvas.findByText('Subsubsection 1.1.1.1');
  await canvas.findByText('Subsubsection 1.1.1.2');
  await canvas.findByText('Subsection 1.2.1');
};

const HIGH_ZOOM_OUTLINE_COUNT = 30;
const CHILD_PARENT_NUMBER = 12;

const createHighZoomState = () => ({
  viewer: {
    openElements: {
      MobilePanelWrapper: true,
      outlinesPanel: true,
      bookmarkOutlineFlyout: false,
    },
  },
  document: {
    outlines: {
      1: createOutlines(Array.from({ length: HIGH_ZOOM_OUTLINE_COUNT }, (_, i) => ({
        name: `Chapter ${i + 1}`,
        children: [],
      }))),
    },
  },
});

// Same hit-test as expectScrolledIntoFullView, but without scrolling first. Use it to assert that
// several elements are on screen together as soon as the form opens, which the scrolling helper
// cannot show because each call may move the panel. Only the control itself or a descendant may be
// hit: these controls are interactive, so a hit on an ancestor means the panel clips or covers them.
const expectInFullViewWithoutScrolling = (element, label) => {
  const { top, bottom, left, right } = element.getBoundingClientRect();
  // Sample well inside the box: rounded corners of a control are not hit-testable, so a 1px corner
  // sample lands on the parent and reports a false clip.
  const inset = 4;
  const points = [[left + inset, top + inset], [right - inset, bottom - inset], [(left + right) / 2, (top + bottom) / 2]];
  points.forEach(([x, y]) => {
    const hit = document.elementFromPoint(x, y);
    const isVisible = !!hit && element.contains(hit);
    expect(isVisible, `${label} at (${Math.round(x)}, ${Math.round(y)}) is hidden behind .${hit?.className}`).toBe(true);
  });
};

const getAddOutlineButton = (canvas) => canvas.findByRole('button', {
  name: `${getTranslatedText('action.add')} ${getTranslatedText('component.outlinesPanel')}`,
});

const getFormActions = async (canvas) => ({
  titleInput: await canvas.findByRole('textbox'),
  cancelButton: await canvas.findByRole('button', { name: `${getTranslatedText('action.cancel')} ${getTranslatedText('component.outlineTitle')}` }),
  formAddButton: await canvas.findByRole('button', { name: getTranslatedText('action.add'), exact: true }),
});

export const HighZoomViewport = createTemplate({
  mobilePanelWrapper: true,
  initialState: createHighZoomState(),
});
HighZoomViewport.parameters = tinyViewportStoryParameters;
HighZoomViewport.globals = tinyViewportStoryGlobals;
HighZoomViewport.tags = ['vitest'];
HighZoomViewport.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  // 320 x 256 is a 1280 x 1024 display at 400% browser zoom (WCAG 1.4.10 reflow).
  expect(window.innerWidth).toBeLessThanOrEqual(320);
  expect(window.innerHeight).toBeLessThanOrEqual(256);

  await waitFor(() => {
    expect(canvasElement.querySelector('.MobilePanelWrapper')).toBeInTheDocument();
  });

  // With the form closed, the outline row keeps a 48px minimum so the list never collapses.
  const outlineRow = canvasElement.querySelector('.bookmark-outline-row');
  await waitFor(() => {
    expect(outlineRow.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
  });
  const scroller = canvasElement.querySelector('[data-virtuoso-scroller="true"]');
  expect(scroller).toBeInTheDocument();
  expect(scroller.clientHeight).toBeGreaterThan(0);
  expectScrolledIntoFullView(await canvas.findByText('Chapter 1'));
  expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight);

  // Scroll the list to its end and confirm the last outline can be reached.
  scroller.scrollTop = scroller.scrollHeight;
  await waitFor(() => {
    expect(scroller.scrollTop).toBeGreaterThan(0);
  }, { timeout: 5000 });
  expectScrolledIntoFullView(await canvas.findByText(`Chapter ${HIGH_ZOOM_OUTLINE_COUNT}`));
  scroller.scrollTop = 0;

  const addOutlineButton = await getAddOutlineButton(canvas);
  expectScrolledIntoFullView(addOutlineButton);
  await userEvent.click(addOutlineButton);

  // The root form's input and both actions must be reachable.
  const { titleInput, cancelButton, formAddButton } = await getFormActions(canvas);
  // All three must be on screen together when the form opens, before anything scrolls.
  expectInFullViewWithoutScrolling(titleInput, 'Root form title input');
  expectInFullViewWithoutScrolling(cancelButton, 'Root form Cancel button');
  expectInFullViewWithoutScrolling(formAddButton, 'Root form Add button');
};

// Adding a child outline renders the form inside the list, so the list must not be capped to one row.
export const HighZoomAddingChildOutline = createTemplate({
  mobilePanelWrapper: true,
  initialState: createHighZoomState(),
});
HighZoomAddingChildOutline.parameters = tinyViewportStoryParameters;
HighZoomAddingChildOutline.globals = tinyViewportStoryGlobals;
HighZoomAddingChildOutline.tags = ['vitest'];

const addChildOutlineAtHighZoom = async ({ canvasElement }) => {
  const canvas = within(canvasElement);

  // The list is virtualized and re-renders its rows while it measures and scrolls, which detaches
  // any row found earlier. Wait until the scroll position and rendered rows stop changing, and look
  // the parent up again each time it is used.
  const getScroller = () => canvasElement.querySelector('[data-virtuoso-scroller="true"]');
  const waitForListToSettle = () => {
    let previous;
    return waitFor(() => {
      const scroller = getScroller();
      expect(scroller?.clientHeight, 'outline list has no height yet').toBeGreaterThan(0);
      const rows = Array.from(scroller.querySelectorAll('[data-index]')).map((row) => row.dataset.index).join(',');
      const snapshot = `${scroller.scrollTop}|${rows}`;
      const settled = snapshot === previous;
      previous = snapshot;
      expect(settled, 'outline list is still changing').toBe(true);
    }, { timeout: 5000 });
  };

  const parentName = `Chapter ${CHILD_PARENT_NUMBER}`;
  const findParent = async () => {
    await waitForListToSettle();
    if (!canvas.queryByText(parentName)) {
      const scroller = getScroller();
      const rowHeight = scroller.querySelector('[data-index]')?.getBoundingClientRect().height || 44;
      scroller.scrollTop = (CHILD_PARENT_NUMBER - 1) * rowHeight;
      await waitForListToSettle();
    }
    const element = await canvas.findByText(parentName);
    expect(element.getBoundingClientRect().height, `${parentName} has no layout`).toBeGreaterThan(0);
    return element;
  };

  // Select the parent so the add form renders as its child, inside the list. A single click selects
  // after a 300ms double-click window, so wait for the selected state.
  expectScrolledIntoFullView(await findParent());
  await userEvent.click(await findParent());
  await waitFor(async () => {
    expect((await findParent()).closest('.bookmark-outline-single-container')).toHaveClass('selected');
  }, { timeout: 5000 });
  expectScrolledIntoFullView(await getAddOutlineButton(canvas));
  await userEvent.click(await getAddOutlineButton(canvas));

  // The form opens directly beneath the selected parent, and its input and actions are reachable.
  await waitFor(async () => {
    const { titleInput } = await getFormActions(canvas);
    expect(titleInput.getBoundingClientRect().top).toBeGreaterThanOrEqual((await findParent()).getBoundingClientRect().bottom - 1);
  }, { timeout: 5000 });
  expectScrolledIntoFullView((await getFormActions(canvas)).titleInput);
  expectScrolledIntoFullView((await getFormActions(canvas)).cancelButton);
  expectScrolledIntoFullView((await getFormActions(canvas)).formAddButton);
};

HighZoomAddingChildOutline.play = async (context) => {
  // No document is loaded here, so selecting an outline would throw while navigating to it.
  const originalGetDocumentViewer = core.getDocumentViewer;
  core.getDocumentViewer = () => ({ displayBookmark: () => {} });
  try {
    await addChildOutlineAtHighZoom(context);
  } finally {
    core.getDocumentViewer = originalGetDocumentViewer;
  }
};
