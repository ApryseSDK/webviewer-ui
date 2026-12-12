import {
  resolveContentBoxEditorFromPayload,
  applyPropertyChange,
  getFontInfo,
  resolveSelectionChange,
  fetchContentEditingFonts,
  mergeFonts,
  mergeCustomColors,
  toggleFormatValue,
  setFormatValue,
  getFontDisplayValue,
  toggleTextFormat,
  applyTextColor,
  changeZOrder,
  getTextPropertiesFromPlaceholder,
  prepareHyperlinkSelection,
  hasActiveTextSelection,
  getContentEditSelectionMode,
} from './contentEditUtils';

// eslint-disable-next-line custom/no-hex-colors
const testColorHex = '#FF0000';
// eslint-disable-next-line custom/no-hex-colors
const otherColorHex = '#00FF00';

describe('contentEditUtils', () => {
  describe('resolveContentBoxEditorFromPayload', () => {
    const makeEditor = () => ({ insertHyperlink: jest.fn() });

    it('should return the payload when it is the editor', () => {
      const editor = makeEditor();

      expect(resolveContentBoxEditorFromPayload(editor)).toBe(editor);
    });

    it('should return null for empty or non-object payloads', () => {
      expect(resolveContentBoxEditorFromPayload(null)).toBeNull();
      expect(resolveContentBoxEditorFromPayload(undefined)).toBeNull();
      expect(resolveContentBoxEditorFromPayload('text')).toBeNull();
    });

    it('should find an editor stored as a payload value', () => {
      const editor = makeEditor();

      expect(resolveContentBoxEditorFromPayload({ other: 1, editor })).toBe(editor);
    });

    it('should find an editor returned from a nested getEditor', () => {
      const editor = makeEditor();

      expect(resolveContentBoxEditorFromPayload({ box: { getEditor: () => editor } })).toBe(editor);
    });

    it('should return null when no value exposes the hyperlink API', () => {
      expect(resolveContentBoxEditorFromPayload({ a: {}, b: { getEditor: () => ({}) } })).toBeNull();
    });
  });

  describe('applyPropertyChange', () => {
    let instance;

    beforeEach(() => {
      instance = {
        Core: {
          ContentEdit: {
            alignContents: jest.fn(),
            setContentFont: jest.fn(),
            setContentFontSize: jest.fn(),
            setTextAttributes: jest.fn(),
          },
        },
      };
    });

    it('should only use the paragraph command for a selected content box alignment', () => {
      const selectedContentBox = {};

      applyPropertyChange({ instance, selectedContentBox, property: 'TextAlign', value: 'Center' });

      expect(instance.Core.ContentEdit.alignContents).toHaveBeenCalledWith(selectedContentBox, 'Center');
      expect(instance.Core.ContentEdit.setTextAttributes).not.toHaveBeenCalled();
    });

    it('should retain the generic text attribute fallback without a selected content box', () => {
      applyPropertyChange({ instance, selectedContentBox: null, property: 'TextAlign', value: 'Center' });

      expect(instance.Core.ContentEdit.alignContents).not.toHaveBeenCalled();
      expect(instance.Core.ContentEdit.setTextAttributes).toHaveBeenCalledWith({ textAlign: 'Center' });
    });

    it('should retain the generic text attribute update for font changes', () => {
      const selectedContentBox = {};

      applyPropertyChange({ instance, selectedContentBox, property: 'Font', value: 'Arial' });

      expect(instance.Core.ContentEdit.setContentFont).toHaveBeenCalledWith(selectedContentBox, 'Arial');
      expect(instance.Core.ContentEdit.setTextAttributes).toHaveBeenCalledWith({ fontName: 'Arial' });
    });

    it('should update the selected content box and generic text attributes for font size changes', () => {
      const selectedContentBox = {};

      applyPropertyChange({ instance, selectedContentBox, property: 'FontSize', value: '16' });

      expect(instance.Core.ContentEdit.setContentFontSize).toHaveBeenCalledWith(selectedContentBox, '16');
      expect(instance.Core.ContentEdit.setTextAttributes).toHaveBeenCalledWith({ fontSize: '16' });
    });

    it('should ignore unsupported properties', () => {
      applyPropertyChange({ instance, selectedContentBox: {}, property: 'UnsupportedProperty', value: 'value' });

      expect(instance.Core.ContentEdit.alignContents).not.toHaveBeenCalled();
      expect(instance.Core.ContentEdit.setContentFont).not.toHaveBeenCalled();
      expect(instance.Core.ContentEdit.setContentFontSize).not.toHaveBeenCalled();
      expect(instance.Core.ContentEdit.setTextAttributes).not.toHaveBeenCalled();
    });

    it('should ignore unsupported properties when there is no selected content box', () => {
      applyPropertyChange({ instance, selectedContentBox: null, property: 'UnsupportedProperty', value: 'value' });

      expect(instance.Core.ContentEdit.setTextAttributes).not.toHaveBeenCalled();
    });
  });

  describe('resolveSelectionChange', () => {
    let mockContentEditorRef;
    let mockInstance;

    beforeEach(() => {
      mockContentEditorRef = {
        current: {
          getTextAttributes: jest.fn().mockResolvedValue({
            fontColor: testColorHex,
            fontSize: 12,
            fontName: 'Arial',
            textAlign: 'left',
            bold: false,
          }),
          getCachedTextAttributes: jest.fn().mockReturnValue(null),
        },
      };

      mockInstance = {
        Core: {
          Annotations: {
            Color: jest.fn((color) => ({ toHexString: () => color })),
          },
          ContentEdit: {
            Types: { TEXT: 'text', OBJECT: 'object' },
          },
        },
      };
    });

    it('should resolve the TEXT selection mode', async () => {
      const result = await resolveSelectionChange({ instance: mockInstance, contentEditor: mockContentEditorRef.current, fonts: [] });

      expect(result.selectionMode).toBe('text');
    });

    it('should build the format from the attributes plus the color', async () => {
      const result = await resolveSelectionChange({ instance: mockInstance, contentEditor: mockContentEditorRef.current, fonts: [] });

      expect(result.format).toEqual({
        fontColor: testColorHex,
        fontSize: 12,
        fontName: 'Arial',
        textAlign: 'left',
        bold: false,
        color: result.color,
      });
      expect(result.fontObject).toEqual({ FontSize: 12, Font: 'Arial', TextAlign: 'left' });
    });

    it('should flag a font that is not in the list as new', async () => {
      const result = await resolveSelectionChange({ instance: mockInstance, contentEditor: mockContentEditorRef.current, fonts: ['Helvetica'] });

      expect(result.isNewFont).toBe(true);
    });

    it('should not flag a font that is already in the list', async () => {
      const result = await resolveSelectionChange({ instance: mockInstance, contentEditor: mockContentEditorRef.current, fonts: ['Arial'] });

      expect(result.isNewFont).toBe(false);
    });

    it('should reject when the editor cannot return attributes', async () => {
      mockContentEditorRef.current.getTextAttributes.mockRejectedValue(new Error('editor gone'));

      await expect(
        resolveSelectionChange({ instance: mockInstance, contentEditor: mockContentEditorRef.current, fonts: [] })
      ).rejects.toThrow('editor gone');
    });

    describe('getFontInfo', () => {
      it('should extract font object with FontSize, Font, and TextAlign', async () => {
        mockContentEditorRef.current.getTextAttributes.mockResolvedValue({
          fontColor: testColorHex,
          fontSize: 14,
          fontName: 'Helvetica',
          textAlign: 'center',
          bold: true,
        });

        const result = await getFontInfo(
          mockInstance,
          mockContentEditorRef.current,
        );

        expect(result.fontObject).toEqual({
          FontSize: 14,
          Font: 'Helvetica',
          TextAlign: 'center',
        });
      });

      it('should create Color instance with fontColor from attributes', async () => {
        // eslint-disable-next-line custom/no-hex-colors
        const customColor = '#00FF00';
        mockContentEditorRef.current.getTextAttributes.mockResolvedValue({
          fontColor: customColor,
          fontSize: 12,
          fontName: 'Arial',
          textAlign: 'left',
        });

        const result = await getFontInfo(
          mockInstance,
          mockContentEditorRef.current,
        );

        expect(mockInstance.Core.Annotations.Color).toHaveBeenCalledWith(customColor);
        expect(result.color).toBeDefined();
        expect(result.color.toHexString()).toBe(customColor);
      });

      it('should return attribute object with all text properties', async () => {
        const mockAttributes = {
          fontColor: testColorHex,
          fontSize: 18,
          fontName: 'Courier',
          textAlign: 'right',
          bold: true,
          italic: true,
          underline: false,
        };

        mockContentEditorRef.current.getTextAttributes.mockResolvedValue(mockAttributes);

        const result = await getFontInfo(
          mockInstance,
          mockContentEditorRef.current,
        );

        expect(result.attribute).toEqual(mockAttributes);
      });

      it('should preserve the raw, uncleaned font name from attributes', async () => {
        mockContentEditorRef.current.getTextAttributes.mockResolvedValue({
          fontColor: testColorHex,
          fontSize: 12,
          fontName: 'ArialBoldItalic',
          textAlign: 'left',
        });

        const result = await getFontInfo(
          mockInstance,
          mockContentEditorRef.current,
        );

        expect(result.fontObject.Font).toBe('ArialBoldItalic');
      });

      it('should return all three properties: fontObject, color, and attribute', async () => {
        mockContentEditorRef.current.getTextAttributes.mockResolvedValue({
          fontColor: testColorHex,
          fontSize: 12,
          fontName: 'Arial',
          textAlign: 'left',
        });

        const result = await getFontInfo(
          mockInstance,
          mockContentEditorRef.current,
        );

        expect(result).toHaveProperty('fontObject');
        expect(result).toHaveProperty('color');
        expect(result).toHaveProperty('attribute');
      });

      it('should handle different text alignment values', async () => {
        const alignments = ['left', 'center', 'right', 'justify'];

        for (const alignment of alignments) {
          mockContentEditorRef.current.getTextAttributes.mockResolvedValue({
            fontColor: testColorHex,
            fontSize: 12,
            fontName: 'Arial',
            textAlign: alignment,
          });

          const result = await getFontInfo(
            mockInstance,
            mockContentEditorRef.current,
          );

          expect(result.fontObject.TextAlign).toBe(alignment);
        }
      });

      it('should not crash when fontName is a non-string value', async () => {
        // Defensive regression test: getFontInfo must guard against any non-string
        // fontName (e.g. [], null, undefined) and return '' instead of crashing.
        mockContentEditorRef.current.getTextAttributes.mockResolvedValue({
          fontColor: testColorHex,
          fontSize: 12,
          fontName: [],
          textAlign: 'left',
        });

        const result = await getFontInfo(
          mockInstance,
          mockContentEditorRef.current,
        );

        expect(result.fontObject.Font).toBe('');
      });
    });
  });

  describe('font list helpers', () => {
    it('should default fetchContentEditingFonts to an empty list when the lookup resolves null', async () => {
      const instance = { Core: { ContentEdit: { getContentEditingFonts: jest.fn().mockResolvedValue(null) } } };

      await expect(fetchContentEditingFonts(instance)).resolves.toEqual([]);
    });

    it('should append only fonts that are not already listed with mergeFonts', () => {
      expect(mergeFonts(['Arial'], ['Arial', 'Helvetica'])).toEqual(['Arial', 'Helvetica']);
      expect(mergeFonts(['Arial'])).toEqual(['Arial']);
    });
  });

  describe('pure panel helpers', () => {
    it('should lower-case and de-duplicate colors with mergeCustomColors', () => {
      const existing = testColorHex.toLowerCase();
      expect(mergeCustomColors([existing], testColorHex)).toEqual([existing]);
      expect(mergeCustomColors([existing], otherColorHex)).toEqual([existing, otherColorHex.toLowerCase()]);
    });

    it('should not mutate the input format with toggleFormatValue and setFormatValue', () => {
      const format = { bold: false };

      expect(toggleFormatValue(format, 'bold')).toEqual({ bold: true });
      expect(setFormatValue(format, 'textAlign', 'left')).toEqual({ bold: false, textAlign: 'left' });
      expect(format).toEqual({ bold: false });
    });

    it('should separate words and strip style suffixes with getFontDisplayValue', () => {
      expect(getFontDisplayValue('TimesNewRomanBold')).toBe('Times New Roman');
      expect(getFontDisplayValue(undefined)).toBe('');
    });
  });

  describe('toggleTextFormat', () => {
    let instance;
    const box = {};

    beforeEach(() => {
      instance = {
        Core: {
          ContentEdit: {
            toggleBoldContents: jest.fn(),
            toggleItalicContents: jest.fn(),
            toggleUnderlineContents: jest.fn(),
            toggleStrikeContents: jest.fn(),
          },
        },
      };
    });

    it.each([
      ['bold', 'toggleBoldContents'],
      ['italic', 'toggleItalicContents'],
      ['underline', 'toggleUnderlineContents'],
      ['strike', 'toggleStrikeContents'],
    ])('should call the %s command', (decorator, command) => {
      toggleTextFormat({ instance, selectedContentBox: box, decorator });

      expect(instance.Core.ContentEdit[command]).toHaveBeenCalledWith(box);
    });

    it('should do nothing without a selected content box', () => {
      toggleTextFormat({ instance, selectedContentBox: null, decorator: 'bold' });

      Object.values(instance.Core.ContentEdit).forEach((command) => expect(command).not.toHaveBeenCalled());
    });

    it('should ignore an unknown decorator', () => {
      toggleTextFormat({ instance, selectedContentBox: box, decorator: 'sparkle' });

      Object.values(instance.Core.ContentEdit).forEach((command) => expect(command).not.toHaveBeenCalled());
    });
  });

  describe('applyTextColor', () => {
    let instance;
    const box = {};
    const color = 'rebeccapurple';

    beforeEach(() => {
      instance = { Core: { ContentEdit: { setTextColor: jest.fn(), setTextAttributes: jest.fn() } } };
    });

    it('should do nothing without a selected content box', () => {
      applyTextColor({ instance, selectedContentBox: null, textColor: color, hasDomSelection: true });

      expect(instance.Core.ContentEdit.setTextColor).not.toHaveBeenCalled();
    });

    it('should color the whole box when there is no active paragraph editor', () => {
      applyTextColor({ instance, selectedContentBox: box, contentEditor: null, textColor: color, hasDomSelection: true });

      expect(instance.Core.ContentEdit.setTextColor).toHaveBeenCalledWith(box, color);
    });

    it('should color the whole box when there is no DOM selection', () => {
      const contentEditor = { getCurrentSelection: jest.fn() };

      applyTextColor({ instance, selectedContentBox: box, contentEditor, textColor: color, hasDomSelection: false });

      expect(instance.Core.ContentEdit.setTextColor).toHaveBeenCalledWith(box, color);
      expect(contentEditor.getCurrentSelection).not.toHaveBeenCalled();
    });

    it('should color the selection when the editor has a non-empty selection', () => {
      const contentEditor = { getCurrentSelection: () => ({ startIndex: 0, endIndex: 5 }) };

      applyTextColor({ instance, selectedContentBox: box, contentEditor, textColor: color, hasDomSelection: true });

      expect(instance.Core.ContentEdit.setTextColor).toHaveBeenCalledWith(box, color);
      expect(instance.Core.ContentEdit.setTextAttributes).not.toHaveBeenCalled();
    });

    it('should only update the default text color when the selection is empty', () => {
      const contentEditor = {
        getCurrentSelection: () => ({ startIndex: 2, endIndex: 2 }),
        getLastKnownSelection: () => null,
      };

      applyTextColor({ instance, selectedContentBox: box, contentEditor, textColor: color, hasDomSelection: true });

      expect(instance.Core.ContentEdit.setTextColor).not.toHaveBeenCalled();
      expect(instance.Core.ContentEdit.setTextAttributes).toHaveBeenCalledWith({ fontColor: color });
    });

    it('should fall back to the default text color when the editor throws', () => {
      const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
      const contentEditor = {
        getCurrentSelection: () => {
          throw new Error('gone');
        },
      };

      applyTextColor({ instance, selectedContentBox: box, contentEditor, textColor: color, hasDomSelection: true });

      expect(instance.Core.ContentEdit.setTextAttributes).toHaveBeenCalledWith({ fontColor: color });
      spy.mockRestore();
    });
  });

  describe('changeZOrder', () => {
    let editManager;
    let core;
    const box = { getCustomData: jest.fn(() => 'box-1') };

    beforeEach(() => {
      editManager = {
        sendToFront: jest.fn(),
        sendToBack: jest.fn(),
        bringForward: jest.fn(),
        bringBackward: jest.fn(),
      };
      core = { getDocumentViewer: () => ({ getContentEditManager: () => editManager }) };
    });

    it.each([
      ['bringToFront', 'sendToFront'],
      ['sendToBack', 'sendToBack'],
      ['bringForward', 'bringForward'],
      ['sendBackward', 'bringBackward'],
    ])('should map %s to %s', (direction, method) => {
      changeZOrder({ core, selectedContentBox: box, direction });

      expect(editManager[method]).toHaveBeenCalledWith('box-1');
    });

    it('should ignore unknown directions', () => {
      changeZOrder({ core, selectedContentBox: box, direction: 'sideways' });

      Object.values(editManager).forEach((fn) => expect(fn).not.toHaveBeenCalled());
    });

    it('should do nothing without a selected content box', () => {
      changeZOrder({ core, selectedContentBox: null, direction: 'bringToFront' });

      expect(editManager.sendToFront).not.toHaveBeenCalled();
    });
  });

  describe('getTextPropertiesFromPlaceholder', () => {
    const defaultColor = { fallback: true };
    let instance;
    let core;
    let getContentBoxAttributes;

    const makeAnnotation = (type = 'text', isPlaceholder = true) => ({
      isContentEditPlaceholder: () => isPlaceholder,
      getContentEditType: () => type,
      getCustomData: () => 'box-1',
    });

    beforeEach(() => {
      getContentBoxAttributes = jest.fn().mockResolvedValue({
        fontName: 'Arial',
        fontSize: 12,
        textAlign: 'left',
        bold: true,
        italic: false,
        underline: false,
        strike: false,
        fontColors: [{ fontColor: 'rebeccapurple' }],
      });
      core = { getDocumentViewer: () => ({ getContentEditManager: () => ({ getContentBoxAttributes }) }) };
      instance = {
        Core: {
          Annotations: { Color: jest.fn((value) => ({ value })) },
          ContentEdit: { Types: { TEXT: 'text', OBJECT: 'object' } },
        },
      };
    });

    it('should map the content box attributes to panel properties', async () => {
      const result = await getTextPropertiesFromPlaceholder({
        instance, core, annotation: makeAnnotation(), defaultColor,
      });

      expect(getContentBoxAttributes).toHaveBeenCalledWith('box-1');
      expect(result).toEqual({
        Font: 'Arial',
        FontSize: 12,
        textAlign: 'left',
        bold: true,
        italic: false,
        underline: false,
        color: { value: 'rebeccapurple' },
        strike: false,
      });
    });

    it('should use the default color when the box has no font colors', async () => {
      getContentBoxAttributes.mockResolvedValue({ fontName: 'Arial', fontColors: [] });

      const result = await getTextPropertiesFromPlaceholder({
        instance, core, annotation: makeAnnotation(), defaultColor,
      });

      expect(result.color).toBe(defaultColor);
    });

    it('should return undefined for object placeholders and plain annotations', async () => {
      expect(await getTextPropertiesFromPlaceholder({
        instance, core, annotation: makeAnnotation('object'), defaultColor,
      })).toBeUndefined();
      expect(await getTextPropertiesFromPlaceholder({
        instance, core, annotation: makeAnnotation('text', false), defaultColor,
      })).toBeUndefined();
      expect(getContentBoxAttributes).not.toHaveBeenCalled();
    });

    it('should reject when the attribute lookup fails', async () => {
      getContentBoxAttributes.mockRejectedValue(new Error('failed'));

      await expect(getTextPropertiesFromPlaceholder({
        instance, core, annotation: makeAnnotation(), defaultColor,
      })).rejects.toThrow('failed');
    });
  });

  describe('prepareHyperlinkSelection', () => {
    it('should prefer prepareHyperLinkSelection', async () => {
      const editor = { prepareHyperLinkSelection: jest.fn(), loadHyperLinkURL: jest.fn() };

      await prepareHyperlinkSelection(editor);

      expect(editor.prepareHyperLinkSelection).toHaveBeenCalled();
      expect(editor.loadHyperLinkURL).not.toHaveBeenCalled();
    });

    it('should fall back to loadHyperLinkURL', async () => {
      const editor = { loadHyperLinkURL: jest.fn() };

      await prepareHyperlinkSelection(editor);

      expect(editor.loadHyperLinkURL).toHaveBeenCalled();
    });

    it('should not throw without an editor', async () => {
      await expect(prepareHyperlinkSelection(null)).resolves.toBeUndefined();
    });
  });

  describe('getContentEditSelectionMode', () => {
    it('should return null from getContentEditSelectionMode for non-placeholders', () => {
      expect(getContentEditSelectionMode({ isContentEditPlaceholder: () => false })).toBeNull();
      expect(getContentEditSelectionMode({ isContentEditPlaceholder: () => true, getContentEditType: () => 'text' })).toBe('text');
    });
  });

  describe('hasActiveTextSelection', () => {
    it('should use the current selection when it is not empty', () => {
      const editor = { getCurrentSelection: () => ({ startIndex: 1, endIndex: 3 }) };
      expect(hasActiveTextSelection(editor)).toBe(true);
    });

    it('should fall back to the last known selection', () => {
      const editor = {
        getCurrentSelection: () => ({ startIndex: 2, endIndex: 2 }),
        getLastKnownSelection: () => ({ startIndex: 0, endIndex: 4 }),
      };
      expect(hasActiveTextSelection(editor)).toBe(true);
    });

    it('should return false without throwing when there is no editor', () => {
      expect(hasActiveTextSelection(undefined)).toBe(false);
      expect(hasActiveTextSelection(null)).toBe(false);
    });

    it('should return false when the editor has no selection methods', () => {
      expect(hasActiveTextSelection({})).toBe(false);
    });

    it('should return false when the current selection is undefined and there is no last known selection', () => {
      const editor = { getCurrentSelection: () => undefined };

      expect(hasActiveTextSelection(editor)).toBe(false);
    });

    it('should return false when the current selection is empty and the last known selection is undefined', () => {
      const editor = {
        getCurrentSelection: () => ({ startIndex: 2, endIndex: 2 }),
        getLastKnownSelection: () => undefined,
      };

      expect(hasActiveTextSelection(editor)).toBe(false);
    });

    it('should use the last known selection when the current selection is undefined', () => {
      const editor = {
        getCurrentSelection: () => undefined,
        getLastKnownSelection: () => ({ startIndex: 1, endIndex: 5 }),
      };

      expect(hasActiveTextSelection(editor)).toBe(true);
    });

    it('should return false instead of throwing when the editor is gone', () => {
      const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
      const editor = {
        getCurrentSelection: () => {
          throw new Error('gone');
        },
      };

      expect(hasActiveTextSelection(editor)).toBe(false);
      spy.mockRestore();
    });
  });
});
