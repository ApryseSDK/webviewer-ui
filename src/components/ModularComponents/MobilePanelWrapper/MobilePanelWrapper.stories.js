import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import MobilePanelWrapper from './MobilePanelWrapper';
import { isMobileSize } from 'helpers/getDeviceSize';
import { MockApp } from 'src/helpers/storybookHelper';
import { expectScrolledIntoFullView } from 'src/helpers/storybookAssertions.test-helper';
import { mockSavedSignatures } from 'src/components/SignaturePanel/mockedSignatures';
import initialState from 'src/redux/initialState';
import { mockHeadersNormalized, mockModularComponents } from '../AppStories/mockAppState';
import { mobileStoryParameters, mobileStoryGlobals, tinyViewportStoryParameters, tinyViewportStoryGlobals } from 'helpers/storybookParams';
import { within, expect } from 'storybook/test';
import { getTranslatedText } from 'src/helpers/testTranslationHelper';
import core from 'core';
import { PANEL_SIZES } from 'constants/panel';

const mobileWarningStyle = {
  height: '100vh',
  width: '100vw',
  backgroundColor: 'red',
  opacity: '15%',
  textAlign: 'center',
  alignItems: 'center',
  justifyContent: 'center',
  display: 'flex',
};

const renderMobileOnly = (content) => {
  if (!isMobileSize()) {
    return (
      <div style={mobileWarningStyle}>
        VIEW THIS STORY IN MOBILE MODE
      </div>
    );
  }
  return content;
};

export default {
  title: 'ModularComponents/MobilePanel',
  component: MobilePanelWrapper,
  parameters: {
    ...mobileStoryParameters,
    customizableUI: true,
    chromatic: {
      delay: 2000,
      modes: {
        'Light theme RTL': { disable: true },
      },
    },
  },
  globals: mobileStoryGlobals,
};

const createMobileState = (panelName, viewerOverrides = {}) => ({
  ...initialState,
  viewer: {
    ...initialState.viewer,
    bookmarkIconShortcutVisibility: false,
    openElements: {
      ...initialState.viewer.openElements,
      contextMenuPopup: false,
      MobilePanelWrapper: true,
      [panelName]: true,
    },
    activeTabInPanel: {
      ...initialState.viewer.activeTabInPanel,
      tabPanel: panelName,
    },
    savedSignatures: [...mockSavedSignatures],
    ...viewerOverrides,
  },
  featureFlags: {
    ...initialState.featureFlags,
    customizableUI: true,
  },
});

const renderMobileApp = (panelName, viewerOverrides) => (
  renderMobileOnly(
    <MockApp initialState={createMobileState(panelName, viewerOverrides)} />
  )
);

export const MobilePanelWithOutlinePanel = () => renderMobileApp('outlinesPanel');

export const MobilePanelWithBookmarksPanel = () => renderMobileApp('bookmarksPanel');

export const MobilePanelWithFileAttachmentPanel = () => renderMobileApp('fileAttachmentPanel');

export const MobilePanelWithThumbnailsPanel = () => renderMobileApp('thumbnailsPanel');

export const MobilePanelWithLayersPanel = () => renderMobileApp('layersPanel');

export const MobilePanelWithSignatureListPanelEmpty = () => (
  renderMobileOnly(
    <MockApp
      initialState={createMobileState('signatureListPanel', {
        savedSignatures: [],
      })}
    />
  )
);

export const MobilePanelWithSignatureListPanelWithSignatures = () => (
  renderMobileOnly(
    <MockApp
      initialState={createMobileState('signatureListPanel', {
        activeCustomRibbon: 'toolbarGroup-Insert',
        modularHeaders: mockHeadersNormalized,
        modularComponents: mockModularComponents,
        isInDesktopOnlyMode: false,
        activeGroupedItems: [
          'insertGroupedItems',
          'insertToolsGroupedItems',
          'defaultAnnotationUtilities',
        ],
        activeToolName: 'AnnotationCreateSignature',
      })}
    />
  )
);

export const MobilePanelWithCustomPanel = () => (
  renderMobileOnly(
    <MockApp
      initialState={createMobileState('customMainPanel', {
        genericPanels: [
          ...initialState.viewer.genericPanels,
          {
            dataElement: 'customMainPanel',
            render: 'thumbnailsPanel',
          },
        ],
      })}
    />
  )
);

const ThrowOnRender = () => {
  throw new Error('Storybook mobile panel crash test');
};

export const MobilePanelWithErrorBoundary = () => {
  if (!isMobileSize()) {
    return (
      <div style={mobileWarningStyle}>
        VIEW THIS STORY IN MOBILE MODE
      </div>
    );
  }
  const panelState = {
    viewer: {
      ...initialState.viewer,
      openElements: {
        MobilePanelWrapper: true,
        throwingPanel: true,
      },
      mobilePanelSize: PANEL_SIZES.HALF_SIZE,
      isInDesktopOnlyMode: false,
    },
    featureFlags: {
      ...initialState.featureFlags,
      customizableUI: true,
    },
  };
  const store = configureStore({ reducer: () => panelState });
  return (
    <Provider store={store}>
      <MobilePanelWrapper>
        <ThrowOnRender dataElement="throwingPanel" />
      </MobilePanelWrapper>
    </Provider>
  );
};

// In a tiny viewport (320×256) the panel must scroll to every element without a large empty area after the content
const expectMobilePanelScrollsToEndWithSmallGap = (canvasElement) => {
  const wrapper = canvasElement.querySelector('.MobilePanelWrapper');
  const body = canvasElement.querySelector('.mobile-panel-body');
  wrapper.scrollTop = wrapper.scrollHeight;
  const gap = wrapper.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom;
  expect(gap).toBeLessThanOrEqual(16);
};

export const MobilePanelWithThumbnailsPanelAtTinyViewport = () => (
  <MockApp
    initialState={{
      ...createMobileState('thumbnailsPanel', { pageLabels: { 1: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] } }),
      document: { ...initialState.document, totalPages: { 1: 10 } },
    }}
  />
);
MobilePanelWithThumbnailsPanelAtTinyViewport.parameters = tinyViewportStoryParameters;
MobilePanelWithThumbnailsPanelAtTinyViewport.globals = tinyViewportStoryGlobals;
MobilePanelWithThumbnailsPanelAtTinyViewport.tags = ['vitest'];
MobilePanelWithThumbnailsPanelAtTinyViewport.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const thumbnailList = await canvas.findByRole('grid', { name: getTranslatedText('component.thumbnailsPanel') });
  expectMobilePanelScrollsToEndWithSmallGap(canvasElement);

  expectScrolledIntoFullView(canvas.getByRole('button', { name: getTranslatedText('action.zoomOut') }));
  thumbnailList.scrollTop = thumbnailList.scrollHeight;
  expectScrolledIntoFullView((await within(thumbnailList).findByText('10')).closest('[role="gridcell"]'));
  expectScrolledIntoFullView(canvasElement.querySelector('.documentControlsContainer'));
};

const mockSearchResults = Array.from({ length: 20 }, (_, i) => ({
  ambientStr: `Result ${i + 1}`,
  resultStr: 'Result',
  resultStrStart: 0,
  resultStrEnd: 'Result'.length,
  pageNum: 1,
}));

export const MobilePanelWithSearchPanelAtTinyViewport = () => (
  <MockApp
    initialState={{
      ...createMobileState('searchPanel', { pageLabels: { 1: ['1'] } }),
      search: { ...initialState.search, value: 'Result', status: 'SEARCH_DONE' },
    }}
  />
);
MobilePanelWithSearchPanelAtTinyViewport.parameters = tinyViewportStoryParameters;
MobilePanelWithSearchPanelAtTinyViewport.globals = tinyViewportStoryGlobals;
MobilePanelWithSearchPanelAtTinyViewport.tags = ['vitest'];
MobilePanelWithSearchPanelAtTinyViewport.beforeEach = () => {
  const { getDocumentViewer, getDocumentViewers } = core;
  const documentViewer = { ...getDocumentViewer(), getPageSearchResults: () => mockSearchResults, getActiveSearchResult: () => undefined };
  core.getDocumentViewer = () => documentViewer;
  core.getDocumentViewers = () => [documentViewer];
  return () => {
    core.getDocumentViewer = getDocumentViewer;
    core.getDocumentViewers = getDocumentViewers;
  };
};
MobilePanelWithSearchPanelAtTinyViewport.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const resultList = await canvas.findByRole('list', { name: getTranslatedText('option.searchPanel.searchResults') });
  expectMobilePanelScrollsToEndWithSmallGap(canvasElement);

  const panel = within(canvasElement.querySelector('.MobilePanelWrapper'));
  expectScrolledIntoFullView(panel.getByRole('textbox', { name: getTranslatedText('message.searchDocumentPlaceholder') }));
  resultList.scrollTop = resultList.scrollHeight;
  expectScrolledIntoFullView(await within(resultList).findByText('20'));
};
