jest.mock('actions', () => ({ __esModule: true, default: {} }));
jest.mock('helpers/applyRedactions', () => jest.fn());
jest.mock('helpers/getGroupedLinkAnnotations', () => jest.fn());
jest.mock('file-saver', () => ({ saveAs: jest.fn() }));
jest.mock('helpers/getHashParameters', () => ({ __esModule: true, default: jest.fn(() => false) }));

class FileAttachmentAnnotation {
  getFileMetadata() {
    return { mimeType: 'application/pdf' };
  }
}
class SoundAnnotation {
  hasAudioData() {
    return true;
  }
}
class LineAnnotation {
  Measure = {};
}
class PushButtonWidgetAnnotation {}
class GenericAnnotation {
  ToolName = 'AnnotationCreateRectangle';
  isContentEditPlaceholder() {
    return false;
  }
}

describe('annotationPopupButtonBehavior visibility', () => {
  let originalCore;
  let canShowModule;

  beforeAll(() => {
    originalCore = window.Core;
    window.Core = {
      Tools: { ToolNames: new Proxy({}, { get: (_, name) => name }) },
      Annotations: { FileAttachmentAnnotation, SoundAnnotation, LineAnnotation, PushButtonWidgetAnnotation },
      ContentEdit: { Types: { TEXT: 'text' } },
      SupportedFileFormats: { CLIENT: ['pdf'], SERVER: ['pdf'] },
      mimeTypeToExtension: { 'application/pdf': 'pdf' },
    };
    canShowModule = require('./annotationPopupButtonBehavior');
  });

  const canShowAnnotationPopupButton = (name, props) => canShowModule[name](props);

  afterAll(() => {
    window.Core = originalCore;
  });

  // Each entry: [dataElement, props that make the button visible]
  const visibleCases = [
    ['canShowViewFile', {
      focusedAnnotation: new FileAttachmentAnnotation(),
      isMultiTab: true,
    }],
    ['canShowComment', {
      focusedAnnotation: new GenericAnnotation(),
    }],
    ['canShowEditStyle', {
      focusedAnnotation: new GenericAnnotation(),
      canModify: true,
      hasStyle: true,
    }],
    ['canShowContentEdit', {
      focusedAnnotation: { isContentEditPlaceholder: () => true, getContentEditType: () => 'text' },
    }],
    ['canShowFormField', {
      focusedAnnotation: new GenericAnnotation(),
      includesFormFieldAnnotation: true,
      isInFormFieldCreationMode: true,
    }],
    ['canShowClearSignature', {
      canModify: true,
      isAppearanceSignature: true,
    }],
    ['canShowRedact', {
      core: { isAnnotationRedactable: () => true },
      focusedAnnotation: new GenericAnnotation(),
    }],
    ['canShowGroup', {
      canModify: true,
      isFocusedAnnotationSelected: true,
      canGroup: true,
    }],
    ['canShowUngroup', {
      canUngroup: true,
    }],
    ['canShowAlign', {
      canModify: true,
      areMultipleAnnotationsSelected: true,
    }],
    ['canShowDelete', {
      canModify: true,
    }],
    ['canShowCalibrate', {
      focusedAnnotation: new LineAnnotation(),
      canModify: true,
    }],
    ['canShowLink', {
      focusedAnnotation: new GenericAnnotation(),
      canModify: true,
    }],
    ['canShowFileDownload', {
      focusedAnnotation: new FileAttachmentAnnotation(),
    }],
    ['canShowPlaySound', {
      focusedAnnotation: new SoundAnnotation(),
    }],
  ];

  it.each(visibleCases)('should show %s when its conditions are met', (dataElement, props) => {
    expect(canShowAnnotationPopupButton(dataElement, props)).toBeTruthy();
  });

  const hiddenByDefaultCases = visibleCases.filter(([dataElement]) => dataElement !== 'canShowComment');
  it.each(hiddenByDefaultCases)('should not show %s when given no props that satisfy it', (dataElement) => {
    const props = {
      focusedAnnotation: { isContentEditPlaceholder: () => false },
      core: { isAnnotationRedactable: () => false },
    };
    expect(canShowAnnotationPopupButton(dataElement, props)).toBeFalsy();
  });

  it('should hide the comment button when both the notes panel and inline commenting are disabled', () => {
    expect(canShowAnnotationPopupButton('canShowComment', {
      focusedAnnotation: new GenericAnnotation(),
      isNotesPanelDisabled: true,
      isInlineCommentingDisabled: true,
    })).toBeFalsy();
  });

  const modifiable = { canModify: true, focusedAnnotation: new GenericAnnotation() };

  it.each([
    ['a tool that cannot have links', { focusedAnnotation: { ToolName: 'CROP', isContentEditPlaceholder: () => false } }],
    ['a sound annotation', { focusedAnnotation: Object.assign(new SoundAnnotation(), { isContentEditPlaceholder: () => false }) }],
    ['a form field annotation', { includesFormFieldAnnotation: true }],
    ['an appearance signature', { isAppearanceSignature: true }],
    ['an annotation that cannot be modified', { canModify: false }],
  ])('should hide the link button for %s', (_, overrides) => {
    expect(canShowAnnotationPopupButton('canShowLink', { ...modifiable, ...overrides })).toBeFalsy();
  });

  it.each([
    ['a tool with no styling', { focusedAnnotation: { ToolName: 'CROP', isContentEditPlaceholder: () => false } }],
    ['a push button widget', { focusedAnnotation: Object.assign(new PushButtonWidgetAnnotation(), { isContentEditPlaceholder: () => false }) }],
    ['multiple annotations without ungroup', { areMultipleAnnotationsSelected: true, canUngroup: false, isFocusedAnnotationSelected: true }],
    ['an appearance signature', { isAppearanceSignature: true }],
    ['a disabled style panel not in a flyout', { isStylePanelDisabled: true }],
  ])('should hide the style button for %s', (_, overrides) => {
    expect(canShowAnnotationPopupButton('canShowEditStyle', { ...modifiable, hasStyle: true, ...overrides })).toBeFalsy();
  });

  it('should show the style button for multiple annotations when ungroup is possible', () => {
    expect(canShowAnnotationPopupButton('canShowEditStyle', {
      ...modifiable, hasStyle: true, areMultipleAnnotationsSelected: true, canUngroup: true, isFocusedAnnotationSelected: true,
    })).toBeTruthy();
  });

  it('should show the style button in a flyout even when the style panel is disabled', () => {
    expect(canShowAnnotationPopupButton('canShowEditStyle', {
      ...modifiable, hasStyle: true, isStylePanelDisabled: true, stylePanelInFlyout: { dataElement: 'f' },
    })).toBeTruthy();
  });

  it.each([
    ['multiple annotations are selected', { areMultipleAnnotationsSelected: true }],
    ['a form field annotation is included', { includesFormFieldAnnotation: true }],
  ])('should hide the redact button when %s', (_, overrides) => {
    expect(canShowAnnotationPopupButton('canShowRedact', {
      core: { isAnnotationRedactable: () => true }, focusedAnnotation: new GenericAnnotation(), ...overrides,
    })).toBeFalsy();
  });

  it('should hide the group button when a form field annotation is included', () => {
    expect(canShowAnnotationPopupButton('canShowGroup', {
      canModify: true, isFocusedAnnotationSelected: true, canGroup: true, includesFormFieldAnnotation: true,
    })).toBeFalsy();
  });

  it('should hide the form field button for a push button widget', () => {
    expect(canShowAnnotationPopupButton('canShowFormField', {
      focusedAnnotation: new PushButtonWidgetAnnotation(), includesFormFieldAnnotation: true, isInFormFieldCreationMode: true,
    })).toBeFalsy();
  });

  it('should hide the view file button for an unsupported file type or outside multi-tab mode', () => {
    const annot = new FileAttachmentAnnotation();
    annot.getFileMetadata = () => ({ mimeType: 'application/zip' });
    expect(canShowAnnotationPopupButton('canShowViewFile', { focusedAnnotation: annot, isMultiTab: true })).toBeFalsy();
    expect(canShowAnnotationPopupButton('canShowViewFile', { focusedAnnotation: new FileAttachmentAnnotation(), isMultiTab: false })).toBeFalsy();
  });

  it('should hide the play sound button when multiple annotations are selected', () => {
    expect(canShowAnnotationPopupButton('canShowPlaySound', {
      focusedAnnotation: new SoundAnnotation(), areMultipleAnnotationsSelected: true,
    })).toBeFalsy();
  });

  it('should show the comment button for multiple annotations only when the focused one is not selected', () => {
    const base = { focusedAnnotation: new GenericAnnotation(), areMultipleAnnotationsSelected: true };
    expect(canShowAnnotationPopupButton('canShowComment', { ...base, isFocusedAnnotationSelected: true })).toBeFalsy();
    expect(canShowAnnotationPopupButton('canShowComment', { ...base, isFocusedAnnotationSelected: false })).toBeTruthy();
  });

  it.each([
    ['a content edit placeholder', { focusedAnnotation: { isContentEditPlaceholder: () => true } }],
    ['a crop annotation', { focusedAnnotation: { ToolName: 'CROP', isContentEditPlaceholder: () => false } }],
    ['an appearance signature', { isAppearanceSignature: true }],
    ['a form field annotation', { includesFormFieldAnnotation: true }],
  ])('should hide the comment button for %s', (_, overrides) => {
    const props = { focusedAnnotation: new GenericAnnotation(), ...overrides };
    expect(canShowAnnotationPopupButton('canShowComment', props)).toBeFalsy();
  });

  it('should hide the clear signature button when the form field button is visible', () => {
    expect(canShowAnnotationPopupButton('canShowClearSignature', {
      focusedAnnotation: new GenericAnnotation(),
      canModify: true,
      isAppearanceSignature: true,
      includesFormFieldAnnotation: true,
      isInFormFieldCreationMode: true,
    })).toBeFalsy();
  });

  it('should hide the delete button when the clear signature button is visible', () => {
    expect(canShowAnnotationPopupButton('canShowDelete', {
      canModify: true,
      isAppearanceSignature: true,
    })).toBeFalsy();
  });
});
