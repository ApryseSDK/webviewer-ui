import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SavedSignatures from './SavedSignatures';

jest.mock('react-virtuoso', () => {
  const React = require('react');
  return {
    Virtuoso: ({ totalListHeightChanged }) => (
      <button type="button" onClick={() => totalListHeightChanged?.(432)}>
        Report measured height
      </button>
    ),
  };
});

const SavedSignaturesWithRedux = withProviders(SavedSignatures);
const createSavedSignature = (index) => ({
  fullSignature: { imgSrc: `signature-${index}` },
  initials: null,
});

describe('SavedSignatures Flyout height', () => {
  it('seeds an estimated height and updates it when Virtuoso reports its measurement', async () => {
    const savedSignatures = Array.from({ length: 3 }, (_, index) => createSavedSignature(index));
    const { container } = render(
      <SavedSignaturesWithRedux
        savedSignatures={savedSignatures}
        onFullSignatureSetHandler={jest.fn()}
        onInitialsSetHandler={jest.fn()}
        deleteHandler={jest.fn()}
        currentlySelectedSignature={0}
        isDeleteDisabled={false}
        isFlyout
      />
    );

    const reportMeasuredHeightButton = await screen.findByRole('button', { name: 'Report measured height' });
    const virtuosoContainer = container.querySelector('.saved-signatures-virtuoso-container');
    const heightProperty = '--saved-signatures-virtuoso-height';

    expect(virtuosoContainer.style.getPropertyValue(heightProperty)).toBe('184px');

    userEvent.click(reportMeasuredHeightButton);

    expect(virtuosoContainer.style.getPropertyValue(heightProperty)).toBe('432px');
  });
});
