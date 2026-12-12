import React from 'react';
import { screen, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SignatureListPanel from './SignatureListPanel';
import SavedSignatures from './SavedSignatures';
import SignatureModes from 'constants/signatureModes';

const SignatureListPanelWithRedux = withProviders(SignatureListPanel);
const SavedSignaturesWithRedux = withProviders(SavedSignatures);
const STRESS_TEST_ITEM_COUNT = 50;

const createSavedSignatures = (count) => Array.from({ length: count }, (_, index) => ({
  fullSignature: {
    imgSrc: `full-signature-${index}`,
  },
  initials: {
    imgSrc: `initials-${index}`,
  },
}));

describe('SignatureListPanel component', () => {
  it('renders the component correctly', () => {
    render(<SignatureListPanelWithRedux />);
    screen.getByText(/New Signature/);
  });

  it('Should have h2 on header', () => {
    render(<SignatureListPanelWithRedux />);

    const element = screen.getByText('Signature List');
    expect(element.tagName.toLocaleLowerCase()).toEqual('h2');
  });

  // this test is skipped as there is an issue with JSDOM to be investigated
  // https://github.com/jsdom/jsdom/issues/3359
  it.skip('applies focus-visible styles when focused via keyboard', () => {
    render(<SignatureListPanelWithRedux />);

    const button = screen.getByRole('button', { name: /New Signature/ });

    // Simulate keyboard navigation to focus the button
    // button.focus();
    userEvent.tab();

    // Log the computed styles
    const styles = window.getComputedStyle(button);
    console.log('Computed styles:', styles);

    // Check if the focus-visible styles are applied
    expect(button).toHaveFocus();
    expect(button).toHaveStyle({
      borderWidth: '2px'
    });

    // Simulate mouse click to ensure focus-visible styles are not applied
    userEvent.tab();

    // Check if focus-visible styles are not applied
    expect(button).not.toHaveStyle({
      borderWidth: '2px'
    });
  });

  it('virtualizes flyout signatures and preserves their original indexes', async () => {
    const savedSignatures = createSavedSignatures(STRESS_TEST_ITEM_COUNT);
    const onFullSignatureSetHandler = jest.fn();

    const { container } = render(
      <SavedSignaturesWithRedux
        savedSignatures={savedSignatures}
        onFullSignatureSetHandler={onFullSignatureSetHandler}
        onInitialsSetHandler={jest.fn()}
        deleteHandler={jest.fn()}
        currentlySelectedSignature={0}
        isDeleteDisabled={false}
        signatureMode={SignatureModes.FULL_SIGNATURE}
        isFlyout
      />
    );

    const deleteButtons = await screen.findAllByRole('button', { name: 'Delete' });
    expect(deleteButtons.length).toBeLessThan(savedSignatures.length);
    expect(container.querySelector('.saved-signatures-virtuoso.saved-signatures-virtuoso-flyout')).toBeInTheDocument();

    const signatureButtons = container.querySelectorAll('.signature-row-content.full-signature');
    userEvent.click(signatureButtons[1]);
    expect(onFullSignatureSetHandler).toHaveBeenCalledWith(1);
  });

  it('virtualizes saved signatures under stress', async () => {
    const savedSignatures = createSavedSignatures(STRESS_TEST_ITEM_COUNT);

    render(
      <SavedSignaturesWithRedux
        savedSignatures={savedSignatures}
        onFullSignatureSetHandler={jest.fn()}
        onInitialsSetHandler={jest.fn()}
        deleteHandler={jest.fn()}
        currentlySelectedSignature={0}
        isDeleteDisabled={false}
        signatureMode={SignatureModes.FULL_SIGNATURE}
      />
    );

    expect((await screen.findAllByRole('button', { name: 'Delete' })).length).toBeLessThan(savedSignatures.length);
  });
});