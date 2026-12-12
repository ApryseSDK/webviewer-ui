import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import SignatureOptionsDropdown from './SignatureOptionsDropdown';
import { SignatureOptions } from './SignatureOptionsDropdown.stories';
import SignatureModes from 'constants/signatureModes';

const SignatureOptionsStory = withI18n(SignatureOptions);
const TestSignatureOptions = withProviders(SignatureOptionsDropdown);

function noop() { }

describe('FormFieldEditPopup', () => {
  describe('Component', () => {
    it('Story should not throw any errors', () => {
      expect(() => {
        render(<SignatureOptionsStory />);
      }).not.toThrow();
    });

    it('Should have the correct dropdown label', () => {
      render(
        <TestSignatureOptions
          onChangeHandler={noop}
          initialOptions={'Signature'}
        />,
      );

      const inputElement = screen.getByRole('combobox');
      expect(inputElement).toHaveAccessibleName('Field Type:');
    });

    it('Should preselect the option matching initialOption', () => {
      render(<TestSignatureOptions onChangeHandler={noop} initialOption={SignatureModes.INITIALS} />);

      expect(screen.getByText('Initials')).toBeInTheDocument();
    });

    it('Should toggle the menu when Enter is pressed', () => {
      render(<TestSignatureOptions onChangeHandler={noop} />);
      const combobox = screen.getByRole('combobox');

      fireEvent.keyDown(combobox, { key: 'Enter' });
      expect(screen.getByText('Initials')).toBeInTheDocument();

      fireEvent.keyDown(combobox, { key: 'Enter' });
      expect(screen.queryByText('Initials')).not.toBeInTheDocument();
    });

    it('Should show a heavier border on the control while it is focused', () => {
      const { container } = render(<TestSignatureOptions onChangeHandler={noop} />);
      const control = container.querySelector('[class*="control"]');
      const unfocusedBorder = getComputedStyle(control).borderWidth;

      fireEvent.focus(screen.getByRole('combobox'));

      expect(getComputedStyle(control).borderWidth).not.toBe(unfocusedBorder);
    });

    it('Should highlight the preselected option when the menu opens', () => {
      render(<TestSignatureOptions onChangeHandler={noop} initialOption={SignatureModes.INITIALS} />);

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
      const selected = screen.getByRole('option', { name: 'Initials' });
      const other = screen.getByRole('option', { name: 'Signature' });

      expect(selected.className).not.toBe(other.className);
    });

    it('Should call onChangeHandler with the chosen option and close the menu', () => {
      const onChangeHandler = jest.fn();
      render(<TestSignatureOptions onChangeHandler={onChangeHandler} />);

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
      fireEvent.click(screen.getByText('Initials'));

      expect(onChangeHandler).toHaveBeenCalledWith(expect.objectContaining({ value: SignatureModes.INITIALS }));
      expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
    });
  });
});
