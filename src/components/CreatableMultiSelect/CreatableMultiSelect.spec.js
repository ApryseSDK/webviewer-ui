import React from 'react';
import { render, screen } from '@testing-library/react';
import CreatableMultiSelect from './CreatableMultiSelect';

describe('CreatableMultiSelect default props', () => {
  it('Should fall back to an empty id and label when neither is passed', () => {
    const { container } = render(<CreatableMultiSelect />);
    const label = container.querySelector('.creatable-multi-select-label');

    expect(label.getAttribute('for')).toBe('');
    expect(label.textContent).toBe('');
  });

  it('Should use the provided id/label instead of the defaults', () => {
    const { container } = render(<CreatableMultiSelect id="tag-picker" label="Tags" />);
    const label = container.querySelector('.creatable-multi-select-label');

    expect(label.getAttribute('for')).toBe('tag-picker');
    expect(screen.getByText('Tags')).toBe(label);
  });
});
