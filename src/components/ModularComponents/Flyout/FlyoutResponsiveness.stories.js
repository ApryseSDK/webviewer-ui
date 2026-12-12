import { userEvent, within, expect } from 'storybook/test';
import Flyout from '../FlyoutContainer';
import { createMockAppTemplate } from '../AppStories/helpers/appResponsivenessHelpers';
import { getTranslatedText } from 'src/helpers/testTranslationHelper';
import { expectScrolledIntoFullView } from 'helpers/storybookAssertions.test-helper';
import { tinyViewportStoryParameters, tinyViewportStoryGlobals } from 'helpers/storybookParams';

export default {
  title: 'ModularComponents/Flyout',
  component: Flyout,
};

export const FlyoutResponsiveness = createMockAppTemplate({ isOffset: true });

FlyoutResponsiveness.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const viewFlyoutToggle = await canvas.findByRole('button', { name: getTranslatedText('component.viewControls') });
  await userEvent.click(viewFlyoutToggle);
  const flyoutHeader = await canvas.findByText(getTranslatedText('option.displayMode.pageTransition'));
  expect(flyoutHeader).toBeInTheDocument();
};

export const FlyoutAtTinyViewport = createMockAppTemplate();
FlyoutAtTinyViewport.parameters = tinyViewportStoryParameters;
FlyoutAtTinyViewport.globals = tinyViewportStoryGlobals;
FlyoutAtTinyViewport.tags = ['vitest'];
// Simulate a host page with a header above WebViewer. The transform mimics the `<apryse-webviewer>` host, which makes the
// fixed mobile flyout position against WebViewer instead of the window. getAppRect measures `#storybook-root` in Storybook,
// which is the canvas element in the Storybook UI; the Vitest canvas has no id, so give it one.
FlyoutAtTinyViewport.beforeEach = ({ canvasElement }) => {
  const header = document.createElement('div');
  header.className = 'simulated-page-header';
  header.style.cssText = 'position: fixed; inset-block-start: 0; inset-inline: 0; height: 60px; z-index: 1000; background: lightblue;';
  document.body.append(header);

  const { id, style: { cssText } } = canvasElement;
  canvasElement.id = 'storybook-root';
  canvasElement.style.cssText += 'transform: scale(1); margin-block-start: 60px; height: calc(100vh - 60px);';

  return () => {
    header.remove();
    canvasElement.id = id;
    canvasElement.style.cssText = cssText;
  };
};
FlyoutAtTinyViewport.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  await userEvent.click(await canvas.findByRole('button', { name: getTranslatedText('component.menuOverlay') }));

  const items = await canvas.findAllByRole('listitem');
  expect(items[0].closest('.Flyout.mobile')).not.toBeNull();
  expectScrolledIntoFullView(items[0]);
  expectScrolledIntoFullView(items[items.length - 1]);
};
