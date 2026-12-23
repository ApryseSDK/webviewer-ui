import { isNoteEligibleAnnotation } from 'helpers/notesPanelAnnotationEligibility';

const createAnnotation = ({ isReply = false, isGrouped = false, isContentEditPlaceholder = false, ...properties } = {}) => {
  const annot = new window.Core.Annotations.StickyAnnotation();
  Object.assign(annot, { Listable: true, Hidden: false }, properties);
  annot.isReply = () => isReply;
  annot.isGrouped = () => isGrouped;
  annot.isContentEditPlaceholder = () => isContentEditPlaceholder;
  return annot;
};

// Widgets need a form field to construct, so a prototype-only instance is enough for instanceof checks.
// Own properties are defined (not assigned) because Listable is an accessor on the prototype.
const createWidget = ({ Hidden = false } = {}) => Object.create(window.Core.Annotations.WidgetAnnotation.prototype, {
  Listable: { value: true },
  Hidden: { value: Hidden },
  isReply: { value: () => false },
  isGrouped: { value: () => false },
  isContentEditPlaceholder: { value: () => false },
});

describe('isNoteEligibleAnnotation', () => {
  it('should accept a listable, visible, ungrouped, non-reply annotation', () => {
    expect(isNoteEligibleAnnotation(createAnnotation())).toBe(true);
  });

  it.each([
    ['a non-listable annotation', { Listable: false }],
    ['a reply', { isReply: true }],
    ['a hidden annotation', { Hidden: true }],
    ['a grouped annotation', { isGrouped: true }],
    ['a crop annotation', { ToolName: window.Core.Tools.ToolNames.CROP }],
    ['a content edit placeholder', { isContentEditPlaceholder: true }],
  ])('should reject %s', (_description, overrides) => {
    expect(isNoteEligibleAnnotation(createAnnotation(overrides))).toBe(false);
  });

  describe('widget annotations', () => {
    it('should reject a widget unless form field creation mode is active', () => {
      expect(isNoteEligibleAnnotation(createWidget())).toBe(false);
      expect(isNoteEligibleAnnotation(createWidget(), { isInFormFieldCreationMode: false })).toBe(false);
    });

    it('should accept a widget in form field creation mode', () => {
      expect(isNoteEligibleAnnotation(createWidget(), { isInFormFieldCreationMode: true })).toBe(true);
    });

    it('should still apply the generic rules to a widget in form field creation mode', () => {
      expect(isNoteEligibleAnnotation(createWidget({ Hidden: true }), { isInFormFieldCreationMode: true })).toBe(false);
    });

    it('should not let form field creation mode admit a non-listable non-widget annotation', () => {
      expect(isNoteEligibleAnnotation(createAnnotation({ Listable: false }), { isInFormFieldCreationMode: true })).toBe(false);
    });
  });
});
