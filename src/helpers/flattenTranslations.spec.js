import flattenTranslations from './flattenTranslations';

describe('flattenTranslations', () => {
  it('replaces translation entries with their translation string', () => {
    const data = {
      action: {
        leaves: { translation: 'Leaves', context: 'exits the current location' },
        back: { translation: 'Back', context: '' },
      },
    };

    expect(flattenTranslations(data)).toEqual({
      action: { leaves: 'Leaves', back: 'Back' },
    });
  });

  it('keeps plain strings and arrays unchanged', () => {
    const data = {
      action: { add: 'Add' },
      datePicker: { months: ['January', 'February'] },
    };

    expect(flattenTranslations(data)).toEqual(data);
  });

  it('treats an entry without context as a translation entry', () => {
    expect(flattenTranslations({ add: { translation: 'Add' } })).toEqual({ add: 'Add' });
  });

  it('does not treat a group containing other keys as a translation entry', () => {
    const data = { group: { translation: { translation: 'Translation', context: '' }, other: 'Other' } };

    expect(flattenTranslations(data)).toEqual({ group: { translation: 'Translation', other: 'Other' } });
  });
});
