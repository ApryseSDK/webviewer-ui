import { annotationMapKeys } from 'constants/map';
import { POPUP_VARIANTS, POPUP_VARIANT_KEYS, getPopupVariantKey } from './popupVariants';

jest.mock('./InlineCommentingPopup', () => jest.fn(() => null));
jest.mock('./InlineCommentingOfficeEditorPopupContainer', () => jest.fn(() => null));
jest.mock('./InlineCommentingSpreadsheetEditorPopupContainer', () => jest.fn(() => null));

describe('popupVariants', () => {
  describe('getPopupVariantKey', () => {
    it.each([
      ['a tracked change', annotationMapKeys.TRACKED_CHANGE],
      ['an Office Editor comment', annotationMapKeys.OFFICE_EDITOR_COMMENT],
    ])('should pick the Office Editor variant for %s in Office Editor mode', (_, annotationKey) => {
      expect(getPopupVariantKey({ isOfficeEditorMode: true, annotationKey })).toBe(POPUP_VARIANT_KEYS.OFFICE_EDITOR);
    });

    it.each([
      ['a tracked change', annotationMapKeys.TRACKED_CHANGE],
      ['an Office Editor comment', annotationMapKeys.OFFICE_EDITOR_COMMENT],
    ])('should fall back to the default variant for %s outside Office Editor mode', (_, annotationKey) => {
      expect(getPopupVariantKey({ isOfficeEditorMode: false, annotationKey })).toBe(POPUP_VARIANT_KEYS.DEFAULT);
    });

    it('should pick the Spreadsheet Editor variant for a spreadsheet comment', () => {
      expect(
        getPopupVariantKey({ isOfficeEditorMode: false, annotationKey: annotationMapKeys.SPREADSHEET_EDITOR_COMMENT }),
      ).toBe(POPUP_VARIANT_KEYS.SPREADSHEET_EDITOR);
    });

    it.each([
      ['an unrelated annotation', annotationMapKeys.FREE_TEXT],
      ['no annotation key', null],
      ['an undefined annotation key', undefined],
    ])('should pick the default variant for %s, even in Office Editor mode', (_, annotationKey) => {
      expect(getPopupVariantKey({ isOfficeEditorMode: true, annotationKey })).toBe(POPUP_VARIANT_KEYS.DEFAULT);
    });
  });

  describe('POPUP_VARIANTS', () => {
    it.each(Object.values(POPUP_VARIANT_KEYS))('should define a component and props for the %s variant', (key) => {
      expect(POPUP_VARIANTS[key].Component).toEqual(expect.any(Function));
      expect(POPUP_VARIANTS[key].getProps({})).toEqual(expect.any(Object));
    });
  });
});
