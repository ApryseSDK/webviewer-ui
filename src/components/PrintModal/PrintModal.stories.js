import React from 'react';
import PrintModalComponent from './PrintModal';
import PrintModalContainer from './PrintModalContainer';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { userEvent, within, expect } from 'storybook/test';
import { copyMapWithDataProperties } from 'constants/map';
import { getTranslatedText } from 'src/helpers/testTranslationHelper';
const NOOP = () => { };

export default {
  title: 'Components/PrintModal',
  component: PrintModalComponent,
};

const initialState = {
  viewer: {
    disabledElements: {},
    customElementOverrides: {},
    customPanels: [],
    openElements: {
      printModal: true,
    },
    pageLabels: [],
    sortStrategy: 'position',
    colorMap: copyMapWithDataProperties('currentStyleTab', 'iconColor'),
    displayMode: 'Single',
    currentPage: 1
  },
  document: {
    printQuality: 1,
  },
  featureFlags: {
    customizableUI: false,
  },
};

const store = configureStore({
  reducer: () => initialState
});

const props = {
  isDisabled: false,
  isOpen: true,
  isApplyWatermarkDisabled: false,
  existingWatermarksRef: { current: null },
  currentPage: 1,
  pageRange: 'all',
  setIsGrayscale: NOOP,
  setIsCurrentView: NOOP,
  setShouldFlatten: NOOP,
  setIncludeAnnotations: NOOP,
  setIncludeComments: NOOP,
  setIsWatermarkModalVisible: NOOP,
  setAllowWatermarkModal: NOOP,
  closePrintModal: NOOP,
  createPagesAndPrint: NOOP,
  pagesToPrint: [],
  setPagesToPrint: NOOP,
  count: 0,
  isPrinting: false,
};

export const PrintModal = () => (
  <Provider store={store}>
    <div>
      <PrintModalContainer>
        <PrintModalComponent
          {...props}
          isFullAPIEnabled={false}
          useEmbeddedPrint={false}
        />
      </PrintModalContainer>
    </div>
  </Provider>
);

// Testing if we show an error when the user types a page number that is greater than the total number of pages
PrintModal.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const customPagesButton = canvas.getByLabelText(getTranslatedText('option.print.specifyPages'));
  await userEvent.click(customPagesButton);
  const customPagesInput = document.getElementById('specifyPagesInput');
  expect(customPagesInput).toBeInTheDocument();
  await userEvent.click(customPagesInput);
  await userEvent.type(customPagesInput, '11', { delay: 100 });
  const testError = canvas.getByText(`${getTranslatedText('message.errorPageNumberPart1')}${getTranslatedText('message.errorPageNumberPart2')}9.`);
  expect(testError).toBeInTheDocument();
};

export const EmbeddedPrintModal = () => (
  <Provider store={store}>
    <div>
      <PrintModalComponent
        {...props}
        isFullAPIEnabled={true}
        useEmbeddedPrint={true}
      />
    </div>
  </Provider>
);

export const DisabledRasterPrintModal = () => (
  <Provider store={store}>
    <div>
      <PrintModalComponent
        {...props}
        isFullAPIEnabled={true}
        useEmbeddedPrint={false}
        isPrinting={true}
      />
    </div>
  </Provider>
);

export const DisabledEmbeddedPrintModal = () => (
  <Provider store={store}>
    <div>
      <PrintModalComponent
        {...props}
        isFullAPIEnabled={true}
        useEmbeddedPrint={true}
        isPrinting={true}
      />
    </div>
  </Provider>
);

DisabledEmbeddedPrintModal.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);

  const printRadioButtons = canvas.queryAllByRole('radio');
  expect(printRadioButtons.length).toEqual(0);

  const printCheckBoxes = canvas.queryAllByRole('checkbox');
  expect(printCheckBoxes.length).toEqual(0);

  const printButton = canvas.getByLabelText(getTranslatedText('action.print'));
  expect(printButton).toBeDisabled();
};

DisabledRasterPrintModal.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);

  const printRadioButtons = canvas.queryAllByRole('radio');
  expect(printRadioButtons.length).toEqual(0);

  const printCheckBoxes = canvas.queryAllByRole('checkbox');
  expect(printCheckBoxes.length).toEqual(0);

  const printButton = canvas.getByLabelText(getTranslatedText('action.print'));
  expect(printButton).toBeDisabled();
};

export const PrintModalZoom400 = () => (
  <Provider store={store}>
    <PrintModalComponent
      {...props}
      isFullAPIEnabled={false}
      useEmbeddedPrint={false}
    />
  </Provider>
);

PrintModalZoom400.parameters = {
  viewport: {
    options: {
      Zoom400: { name: 'Zoom 400%', styles: { width: '320px', height: '256px' }, type: 'desktop' },
    },
    defaultViewport: 'Zoom400',
  },
  chromatic: {
    modes: {
      'Light theme': { theme: 'light', addonRtl: 'ltr', viewport: [320] },
      'Dark theme': { disable: true },
      'Light theme RTL': { disable: true },
    },
  },
};
PrintModalZoom400.globals = {
  viewport: { value: 'Zoom400', isRotated: false },
};
PrintModalZoom400.tags = ['vitest'];

PrintModalZoom400.play = async ({ canvasElement }) => {
  expect(window.innerWidth).toBeLessThanOrEqual(320);
  expect(window.innerHeight).toBeLessThanOrEqual(256);
  const canvas = within(canvasElement);
  const container = canvasElement.querySelector('.PrintModal .modal-container');
  const settings = canvasElement.querySelector('.PrintModal .settings');
  const printButton = canvas.getByLabelText(getTranslatedText('action.print'));

  const containerRect = container.getBoundingClientRect();
  expect(containerRect.bottom).toBeLessThanOrEqual(window.innerHeight);
  expect(containerRect.right).toBeLessThanOrEqual(window.innerWidth);

  expect(settings.scrollHeight).toBeGreaterThan(settings.clientHeight);
  expect(getComputedStyle(settings).overflowY).toBe('auto');

  expect(printButton.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);

  settings.scrollTop = settings.scrollHeight;
  const lastControl = settings.querySelector('.section:last-of-type') || settings.lastElementChild;
  const settingsRect = settings.getBoundingClientRect();
  const lastRect = lastControl.getBoundingClientRect();
  expect(lastRect.bottom).toBeLessThanOrEqual(settingsRect.bottom + 1);
  expect(lastRect.top).toBeGreaterThanOrEqual(settingsRect.top);
};
