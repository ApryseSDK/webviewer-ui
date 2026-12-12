import { isValidUrlRegex } from './isValidUrl';

describe('isValidUrlRegex', () => {
  it.each([
    'example.com',
    'https://example.com',
    'www.example.co.uk/file.pdf',
    'https://example.com:8080/x.pdf?a=1&b=2#p',
    'bucket.s3.amazonaws.com/key/path.pdf',
  ])('accepts %s', (url) => {
    expect(isValidUrlRegex.test(url)).toBe(true);
  });

  it.each([
    'not a url',
    'foo',
    'http://',
    'example.com/a b',
  ])('rejects %s', (url) => {
    expect(isValidUrlRegex.test(url)).toBe(false);
  });

  it('does not match a trailing line after an unrelated first line', () => {
    expect(isValidUrlRegex.test('foo bar\nexample.com')).toBe(false);
  });

  it('does not catastrophically backtrack on a pathological dotted string', () => {
    const pathologicalInput = `a${'.a'.repeat(5000)} `;

    const start = Date.now();
    const result = isValidUrlRegex.test(pathologicalInput);
    const elapsed = Date.now() - start;

    expect(result).toBe(false);
    expect(elapsed).toBeLessThan(100);
  });
});
