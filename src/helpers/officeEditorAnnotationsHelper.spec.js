import { parseRecordId } from './officeEditorAnnotationsHelper';

describe('officeEditorAnnotationsHelper', () => {
  describe('parseRecordId', () => {
    it('Should return null for an empty string without warning', () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const result = parseRecordId('');
      expect(result).toBeNull();
      expect(warnSpy).not.toHaveBeenCalled();
      warnSpy.mockRestore();
    });

    it('Should convert a numeric string to a number', () => {
      const result = parseRecordId('123');
      expect(result).toBe(123);
    });

    it.each([' 12 ', '-1'])('Should preserve legacy Number conversion for %s', (value) => {
      expect(parseRecordId(value)).toBe(Number(value));
    });

    it('Should preserve numeric conversion above the safe integer limit', () => {
      const expectedId = Number('9007199254740992');
      expect(parseRecordId('9007199254740992')).toBe(expectedId);
    });

    it('Should return null and warn for a non-numeric string', () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const result = parseRecordId('abc');
      expect(result).toBeNull();
      expect(warnSpy).toHaveBeenCalled();
      warnSpy.mockRestore();
    });
  });
});
