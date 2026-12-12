import getColumnLetter from './getColumnLetter';

describe('getColumnLetter', () => {
  it.each([
    [0, 'A'],
    [4, 'E'],
    [25, 'Z'],
    [26, 'AA'],
    [51, 'AZ'],
    [52, 'BA'],
    [701, 'ZZ'],
    [702, 'AAA'],
  ])('should convert %i to %s', (index, expected) => {
    expect(getColumnLetter(index)).toBe(expected);
  });

  it.each([[-1], [null], [undefined], [1.5], ['3']])('should return an empty string for %p', (value) => {
    expect(getColumnLetter(value)).toBe('');
  });
});
