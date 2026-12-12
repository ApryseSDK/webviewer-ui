import React from 'react';
import { render } from '@testing-library/react';
import RedactionPanelContainerWithProvider from './RedactionPanelContainer';

// RedactionPanel itself is covered elsewhere; RedactionSearchPanel is a heavy, unrelated
// child. Mocking both keeps this test focused on the container's own isCustomPanel/dataElement
// default-parameter handling.
jest.mock('./RedactionPanel', () => () => null);
jest.mock('components/RedactionSearchPanel', () => () => null);
jest.mock('hooks/useCore', () => () => ({
  core: {
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  },
}));

const TestRedactionPanelContainer = withProviders(RedactionPanelContainerWithProvider);

describe('RedactionPanelContainer default props', () => {
  it('Should use the "redactionPanel" data-element when isCustomPanel/dataElement are not passed', () => {
    const { container } = render(<TestRedactionPanelContainer redactionAnnotationsList={[]} />);

    expect(container.querySelector('[data-element="redactionPanel"]')).not.toBeNull();
  });

  it('Should use the provided dataElement instead of the default when isCustomPanel is passed', () => {
    const { container } = render(
      <TestRedactionPanelContainer
        redactionAnnotationsList={[]}
        isCustomPanel
        dataElement="customRedactionPanel"
      />
    );

    expect(container.querySelector('[data-element="customRedactionPanel"]')).not.toBeNull();
    expect(container.querySelector('[data-element="redactionPanel"]')).toBeNull();
  });

  it('Should fall back to an empty dataElement when isCustomPanel is passed without one', () => {
    // isCustomPanel alone is falsy whether or not its own default exists, so this is the only
    // case that actually exercises the `dataElement = ''` default (it's otherwise unused
    // whenever isCustomPanel is falsy).
    const { container } = render(
      <TestRedactionPanelContainer redactionAnnotationsList={[]} isCustomPanel />
    );

    expect(container.querySelector('[data-element=""]')).not.toBeNull();
  });
});
