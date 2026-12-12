import React from 'react';
import WatermarkModalComponent from './WatermarkModal';
import { configureStore, combineReducers } from '@reduxjs/toolkit';
import { Provider, } from 'react-redux';
import viewerReducer from 'reducers/viewerReducer';
import initialState from 'src/redux/initialState';
import { expect, userEvent, within } from 'storybook/test';
import { getTranslatedText } from 'src/helpers/testTranslationHelper';

export default {
  title: 'Components/WatermarkModal',
  component: WatermarkModalComponent,
};

const reducer = combineReducers({
  viewer: viewerReducer(initialState.viewer),
});

const store = configureStore({
  reducer,
});

export const WatermarkModal = () => (
  <Provider store={store}>
    <WatermarkModalComponent isVisible />
  </Provider>
);

export const WatermarkModalOpeningColorPicker = WatermarkModal.bind({});

WatermarkModalOpeningColorPicker.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);

  const colorPickerButton = canvas.getByLabelText(/colorSelectButton/i);
  await userEvent.click(colorPickerButton);

  const colorPickerColors = await canvas.findAllByRole('button', { name: new RegExp(`^${getTranslatedText('option.colorPalette.colorLabel')} #`) });
  expect(colorPickerColors.length).toBe(27);
};


const Zoom400Render = () => (
  <Provider store={store}>
    <WatermarkModalComponent isVisible />
  </Provider>
);

const zoom400Viewport = (name, width, height) => ({
  viewport: {
    options: {
      [name]: { name: `${width} x ${height}`, styles: { width: `${width}px`, height: `${height}px` }, type: 'desktop' },
    },
    defaultViewport: name,
  },
  chromatic: {
    modes: {
      'Light theme': { theme: 'light', addonRtl: 'ltr', viewport: [width] },
      'Dark theme': { disable: true },
      'Light theme RTL': { disable: true },
    },
  },
});

const zoom400Play = (width, height) => async ({ canvasElement }) => {
  expect(window.innerHeight).toBeLessThanOrEqual(height);
  const canvas = within(canvasElement);
  const container = canvasElement.querySelector('.Watermark .modal-container');
  const applyButton = canvasElement.querySelector('.add-watermark');
  expect(container.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
  expect(container.scrollHeight).toBeGreaterThan(container.clientHeight);
  container.scrollTop = container.scrollHeight;
  expect(applyButton.getBoundingClientRect().bottom).toBeLessThanOrEqual(container.getBoundingClientRect().bottom + 1);
  expect(canvas.getByLabelText(/colorSelectButton/i)).toBeInTheDocument();
};

export const WatermarkModalZoom400 = Zoom400Render.bind({});
WatermarkModalZoom400.parameters = zoom400Viewport('Zoom400', 320, 256);
WatermarkModalZoom400.globals = { viewport: { value: 'Zoom400', isRotated: false } };
WatermarkModalZoom400.tags = ['vitest'];
WatermarkModalZoom400.play = zoom400Play(320, 256);

export const WatermarkModalZoom400Tall = Zoom400Render.bind({});
WatermarkModalZoom400Tall.parameters = zoom400Viewport('Zoom400Tall', 640, 330);
WatermarkModalZoom400Tall.globals = { viewport: { value: 'Zoom400Tall', isRotated: false } };
WatermarkModalZoom400Tall.tags = ['vitest'];
WatermarkModalZoom400Tall.play = zoom400Play(640, 330);
