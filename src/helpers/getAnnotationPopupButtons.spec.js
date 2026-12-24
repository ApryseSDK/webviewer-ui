import { saveAs } from 'file-saver';

import actions from 'actions';
import applyRedactions from 'helpers/applyRedactions';
import getGroupedLinkAnnotations from 'helpers/getGroupedLinkAnnotations';
import DataElements from 'constants/dataElement';

// Every action creator is a jest.fn so tests can assert which actions were dispatched.
jest.mock('actions', () => {
  const creators = {};
  const proxy = new Proxy(creators, {
    get: (target, name) => {
      if (typeof name !== 'string' || name === '__esModule' || name === 'then') {
        return undefined;
      }
      if (!target[name]) {
        target[name] = jest.fn((...args) => ({ type: name, args }));
      }
      return target[name];
    },
  });
  return { __esModule: true, default: proxy };
});
jest.mock('helpers/applyRedactions', () => jest.fn(() => 'applyRedactionsThunk'));
jest.mock('helpers/getGroupedLinkAnnotations', () => jest.fn(() => []));
jest.mock('file-saver', () => ({ saveAs: jest.fn() }));
jest.mock('helpers/getHashParameters', () => ({ __esModule: true, default: jest.fn(() => false) }));

class SignatureWidgetAnnotation {
  fieldFlags = { get: () => false };
  isContentEditPlaceholder() {
    return false;
  }
  isSignedByAppearance() {
    return true;
  }
  clearSignature = jest.fn();
}
class SoundAnnotation {
  isContentEditPlaceholder() {
    return false;
  }
  hasAudioData() {
    return true;
  }
}
class LineAnnotation {
  Measure = {};
  isContentEditPlaceholder() {
    return false;
  }
}
class FreeTextAnnotation {}
class DateFreeTextAnnotation extends FreeTextAnnotation {
  ToolName = 'AnnotationCreateFreeText';
  isContentEditPlaceholder() {
    return false;
  }
  getDateFormat() {
    return 'yyyy-MM-dd';
  }
}
class TextHighlightAnnotation {
  Opacity = 0;
  isContentEditPlaceholder() {
    return false;
  }
}
class FileAttachmentAnnotation {
  isContentEditPlaceholder() {
    return false;
  }
  getFileMetadata() {
    return { mimeType: 'application/pdf', filename: 'file.pdf' };
  }
  getFileData = jest.fn(async () => 'fileData');
  getFullFileMetadata = jest.fn(async () => ({ fileData: 'blob', fileName: 'file.pdf' }));
}
class GenericAnnotation {
  ToolName = 'AnnotationCreateRectangle';
  isContentEditPlaceholder() {
    return false;
  }
}

describe('getAnnotationPopupButtons', () => {
  let originalCore;
  let getAnnotationPopupButtons;

  beforeAll(() => {
    originalCore = window.Core;
    window.Core = {
      Tools: { ToolNames: new Proxy({}, { get: (_, name) => name }) },
      Annotations: {
        SignatureWidgetAnnotation,
        FreeTextAnnotation,
        FileAttachmentAnnotation,
        SoundAnnotation,
        LineAnnotation,
        WidgetFlags: { READ_ONLY: 'readOnly' },
        PushButtonWidgetAnnotation: class PushButtonWidgetAnnotation {},
        TextHighlightAnnotation,
      },
      ContentEdit: { Types: { TEXT: 'text' } },
      SupportedFileFormats: { CLIENT: ['pdf'], SERVER: ['pdf'] },
      mimeTypeToExtension: { 'application/pdf': 'pdf' },
    };
    getAnnotationPopupButtons = require('./getAnnotationPopupButtons').default;
  });

  afterAll(() => {
    window.Core = originalCore;
  });

  const buildProps = (overrides = {}) => {
    const focusedAnnotation = overrides.focusedAnnotation || new GenericAnnotation();
    const selectedAnnotations = overrides.selectedAnnotations || [focusedAnnotation];
    const annotManager = {
      trigger: jest.fn(),
      ungroupAnnotations: jest.fn(),
      deleteAnnotation: jest.fn(),
      deleteAnnotations: jest.fn(),
    };
    return {
      focusedAnnotation,
      selectedAnnotations,
      focusedAnnotationStyle: { StrokeColor: 'red' },
      canModify: true,
      isFocusedAnnotationSelected: true,
      isRightClickMenu: false,
      core: {
        getAnnotationManager: jest.fn(() => annotManager),
        getContentEditManager: jest.fn(() => ({ isInContentEditMode: () => false, endContentEditMode: jest.fn() })),
        groupAnnotations: jest.fn(),
        ungroupAnnotations: jest.fn(),
        getSelectedAnnotations: jest.fn(() => selectedAnnotations),
        getNumberOfGroups: jest.fn(() => selectedAnnotations.length),
        canModifyContents: jest.fn(() => true),
        isAnnotationRedactable: jest.fn(() => false),
        deleteAnnotations: jest.fn(),
      },
      dispatch: jest.fn(),
      closePopup: jest.fn(),
      closePopupForStylePanel: jest.fn(),
      resetFocusStackToAnnotation: jest.fn(),
      ...overrides,
    };
  };

  const findButton = (props, dataElement) => getAnnotationPopupButtons(props)
    .find((button) => button.dataElement === dataElement);

  const dataElementsOf = (buttons) => buttons.map((button) => button.dataElement);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return comment, style, delete and link buttons in order for a modifiable annotation', () => {
    const buttons = getAnnotationPopupButtons(buildProps());
    expect(dataElementsOf(buttons)).toEqual([
      DataElements.COMMENT_BUTTON,
      DataElements.STYLE_EDIT_BUTTON,
      DataElements.ANNOTATION_DELETE_BUTTON,
      DataElements.LINK_BUTTON,
    ]);
  });

  it('should only return the comment button when the annotation cannot be modified', () => {
    const buttons = getAnnotationPopupButtons(buildProps({ canModify: false }));
    expect(dataElementsOf(buttons)).toEqual([DataElements.COMMENT_BUTTON]);
  });

  it('should hide the style button when the annotation has no style', () => {
    const buttons = getAnnotationPopupButtons(buildProps({ focusedAnnotationStyle: {} }));
    expect(dataElementsOf(buttons)).not.toContain(DataElements.STYLE_EDIT_BUTTON);
  });

  it('should return group and align buttons when multiple annotations are selected', () => {
    const selectedAnnotations = [new GenericAnnotation(), new GenericAnnotation()];
    const buttons = getAnnotationPopupButtons(buildProps({
      focusedAnnotation: selectedAnnotations[0],
      selectedAnnotations,
    }));

    expect(dataElementsOf(buttons)).toEqual(expect.arrayContaining([
      DataElements.GROUP_BUTTON,
      DataElements.OPEN_ALIGNMENT_BUTTON,
    ]));
    expect(dataElementsOf(buttons)).not.toContain(DataElements.COMMENT_BUTTON);
  });

  it('should return the download button for a file attachment annotation', () => {
    const buttons = getAnnotationPopupButtons(buildProps({ focusedAnnotation: new FileAttachmentAnnotation() }));
    expect(dataElementsOf(buttons)).toContain(DataElements.FILE_ATTACHMENT_DOWNLOAD);
  });

  it('should use title for the popup and label for the right click menu', () => {
    const popupDelete = findButton(buildProps({ isRightClickMenu: false }), DataElements.ANNOTATION_DELETE_BUTTON);
    const menuDelete = findButton(buildProps({ isRightClickMenu: true }), DataElements.ANNOTATION_DELETE_BUTTON);

    expect(popupDelete).toMatchObject({ title: 'action.delete', label: '' });
    expect(menuDelete).toMatchObject({ title: '', label: 'action.delete' });
  });

  it('should delete the selected annotations and close the popup when delete is clicked', () => {
    const selectedAnnotations = [new GenericAnnotation(), new GenericAnnotation()];
    const props = buildProps({ focusedAnnotation: selectedAnnotations[0], selectedAnnotations });

    findButton(props, DataElements.ANNOTATION_DELETE_BUTTON).onClick();

    expect(props.core.deleteAnnotations).toHaveBeenCalledWith(selectedAnnotations, undefined, undefined);
    expect(props.closePopup).toHaveBeenCalled();
  });

  it('should delete the selection at click time rather than at render time', () => {
    const props = buildProps();
    const button = findButton(props, DataElements.ANNOTATION_DELETE_BUTTON);
    const laterSelection = [new GenericAnnotation(), new GenericAnnotation()];
    props.core.getSelectedAnnotations.mockReturnValue(laterSelection);

    button.onClick();

    expect(props.core.deleteAnnotations).toHaveBeenCalledWith(laterSelection, undefined, undefined);
  });

  it('should delete only the focused annotation when it is not selected', () => {
    const props = buildProps({
      isFocusedAnnotationSelected: false,
      selectedAnnotations: [new GenericAnnotation()],
    });

    findButton(props, DataElements.ANNOTATION_DELETE_BUTTON).onClick();

    expect(props.core.deleteAnnotations).toHaveBeenCalledWith([props.focusedAnnotation], undefined, undefined);
  });

  describe('click handlers', () => {
    it('should open inline commenting and close the popup when comment is clicked', () => {
      const props = buildProps();
      findButton(props, DataElements.COMMENT_BUTTON).onClick();

      expect(actions.triggerNoteEditing).toHaveBeenCalled();
      expect(actions.openElement).toHaveBeenCalledWith(DataElements.INLINE_COMMENT_POPUP);
      expect(props.closePopup).toHaveBeenCalled();
    });

    it('should show a change date button that opens the date picker for an editable date free text', () => {
      const setDatePickerOpen = jest.fn();
      const props = buildProps({ focusedAnnotation: new DateFreeTextAnnotation(), setDatePickerOpen });
      const button = findButton(props, DataElements.COMMENT_BUTTON);

      button.onClick();

      expect(button).toMatchObject({ title: 'action.changeDate', img: 'icon-tool-fill-and-sign-calendar' });
      expect(setDatePickerOpen).toHaveBeenCalledWith(true);
      expect(actions.triggerNoteEditing).not.toHaveBeenCalled();
    });

    it('should open the notes panel and close the popup when comment is clicked with inline commenting disabled', () => {
      const props = buildProps({ isInlineCommentingDisabled: true });
      findButton(props, DataElements.COMMENT_BUTTON).onClick();

      expect(actions.openElement).toHaveBeenCalledWith(DataElements.NOTES_PANEL);
      expect(actions.closeElement).toHaveBeenCalledWith(DataElements.ANNOTATION_POPUP);
      expect(actions.openElement).not.toHaveBeenCalledWith(DataElements.INLINE_COMMENT_POPUP);
    });

    it('should open the style panel and close the popup when style is clicked', () => {
      const props = buildProps();
      findButton(props, DataElements.STYLE_EDIT_BUTTON).onClick();

      expect(actions.openElement).toHaveBeenCalledWith(DataElements.STYLE_PANEL);
      expect(props.closePopupForStylePanel).toHaveBeenCalled();
    });

    it('should open the style flyout when style is clicked and the flyout is closed', () => {
      const props = buildProps({ stylePanelInFlyout: { dataElement: 'styleFlyout' }, isStylePanelFlyoutOpen: false });
      findButton(props, DataElements.STYLE_EDIT_BUTTON).onClick();

      expect(actions.openFlyout).toHaveBeenCalledWith('styleFlyout', 'annotationStyleEditButton');
      expect(props.closePopupForStylePanel).not.toHaveBeenCalled();
    });

    it('should close the style flyout when style is clicked and the flyout is open', () => {
      const props = buildProps({ stylePanelInFlyout: { dataElement: 'styleFlyout' }, isStylePanelFlyoutOpen: true });
      findButton(props, DataElements.STYLE_EDIT_BUTTON).onClick();

      expect(actions.closeElement).toHaveBeenCalledWith('styleFlyout');
      expect(actions.openFlyout).not.toHaveBeenCalled();
    });

    it('should trigger annotationDoubleClicked when content edit is clicked', () => {
      const focusedAnnotation = new GenericAnnotation();
      focusedAnnotation.isContentEditPlaceholder = () => true;
      focusedAnnotation.getContentEditType = () => 'text';
      const props = buildProps({ focusedAnnotation });
      findButton(props, DataElements.CONTENT_EDIT_BUTTON).onClick();

      expect(props.core.getAnnotationManager().trigger).toHaveBeenCalledWith('annotationDoubleClicked', focusedAnnotation);
      expect(actions.closeElement).toHaveBeenCalledWith(DataElements.ANNOTATION_POPUP);
    });

    it('should open the form field panel when form field edit is clicked', () => {
      const props = buildProps({ includesFormFieldAnnotation: true, isInFormFieldCreationMode: true });
      findButton(props, DataElements.FORM_FIELD_EDIT_BUTTON).onClick();

      expect(actions.openElement).toHaveBeenCalledWith(DataElements.FORM_FIELD_PANEL);
      expect(props.closePopup).toHaveBeenCalled();
    });

    it('should clear the signature when clear signature is clicked', () => {
      const focusedAnnotation = new SignatureWidgetAnnotation();
      const props = buildProps({ focusedAnnotation });
      findButton(props, DataElements.CLEAR_SIGNATURE_BUTTON).onClick();

      expect(focusedAnnotation.clearSignature).toHaveBeenCalled();
      expect(props.resetFocusStackToAnnotation).toHaveBeenCalledWith(focusedAnnotation);
      expect(props.closePopup).toHaveBeenCalled();
    });

    it('should show a non-clickable clear signature button for a read-only signature', () => {
      const focusedAnnotation = new SignatureWidgetAnnotation();
      focusedAnnotation.fieldFlags = { get: () => true };
      const button = findButton(buildProps({ focusedAnnotation }), DataElements.CLEAR_SIGNATURE_BUTTON);

      expect(button).toMatchObject({ title: 'action.readOnlySignature' });
      expect(button.isNotClickableSelector()).toBe(true);
    });

    it('should apply redactions when redact is clicked', () => {
      const props = buildProps();
      props.core.isAnnotationRedactable.mockReturnValue(true);
      findButton(props, DataElements.REDACT_BUTTON).onClick();

      expect(applyRedactions).toHaveBeenCalledWith(props.focusedAnnotation, undefined, undefined);
      expect(props.dispatch).toHaveBeenCalledWith('applyRedactionsThunk');
      expect(actions.closeElement).toHaveBeenCalledWith(DataElements.ANNOTATION_POPUP);
    });

    describe('with multiple annotations selected', () => {
      const buildMultiSelectProps = (overrides) => {
        const selectedAnnotations = [new GenericAnnotation(), new GenericAnnotation()];
        return buildProps({ focusedAnnotation: selectedAnnotations[0], selectedAnnotations, ...overrides });
      };

      it('should group the selected annotations when group is clicked', () => {
        const props = buildMultiSelectProps();
        findButton(props, DataElements.GROUP_BUTTON).onClick();

        const selected = props.core.getSelectedAnnotations();
        expect(props.core.groupAnnotations).toHaveBeenCalledWith(selected[0], selected, undefined);
      });

      it('should ungroup the selected annotations when ungroup is clicked', () => {
        const props = buildMultiSelectProps();
        props.core.getNumberOfGroups.mockReturnValue(1);
        findButton(props, DataElements.UNGROUP_BUTTON).onClick();

        expect(props.core.ungroupAnnotations).toHaveBeenCalledWith(props.core.getSelectedAnnotations(), undefined);
      });

      it('should open the alignment popup when align is clicked', () => {
        const props = buildMultiSelectProps();
        findButton(props, DataElements.OPEN_ALIGNMENT_BUTTON).onClick();

        expect(actions.openElement).toHaveBeenCalledWith(DataElements.ANNOTATION_ALIGNMENT_POPUP);
        expect(props.closePopup).toHaveBeenCalled();
      });
    });

    it('should open the calibration modal when calibrate is clicked', () => {
      const props = buildProps({ focusedAnnotation: new LineAnnotation() });
      findButton(props, DataElements.CALIBRATION_POPUP_BUTTON).onClick();

      expect(actions.closeElement).toHaveBeenCalledWith(DataElements.ANNOTATION_POPUP);
      expect(actions.openElement).toHaveBeenCalledWith(DataElements.CALIBRATION_MODAL);
      expect(props.closePopup).not.toHaveBeenCalled();
    });

    it('should open the link modal when link is clicked and there is no associated link', () => {
      const props = buildProps({ hasAssociatedLink: false });
      findButton(props, DataElements.LINK_BUTTON).onClick();

      expect(actions.openElement).toHaveBeenCalledWith(DataElements.LINK_MODAL);
    });

    describe('link button with an associated link', () => {
      it('should unlink and delete the link annotations, then close the popup', () => {
        const linkAnnot = {};
        getGroupedLinkAnnotations.mockReturnValue([linkAnnot]);
        const props = buildProps({ hasAssociatedLink: true });
        const annotManager = props.core.getAnnotationManager();

        findButton(props, DataElements.LINK_BUTTON).onClick();

        expect(annotManager.ungroupAnnotations).toHaveBeenCalledWith([linkAnnot]);
        expect(annotManager.deleteAnnotation).toHaveBeenCalledWith(linkAnnot, null, true);
        expect(props.closePopup).toHaveBeenCalled();
      });

      it('should also delete a fully transparent text highlight together with its link', () => {
        const linkAnnot = {};
        const highlight = new TextHighlightAnnotation();
        getGroupedLinkAnnotations.mockReturnValue([linkAnnot]);
        const props = buildProps({ focusedAnnotation: highlight, hasAssociatedLink: true });
        const annotManager = props.core.getAnnotationManager();

        findButton(props, DataElements.LINK_BUTTON).onClick();

        expect(annotManager.deleteAnnotations).toHaveBeenCalledWith([highlight, linkAnnot], null, true);
        expect(annotManager.deleteAnnotation).not.toHaveBeenCalled();
      });
    });

    it('should save the attachment when file download is clicked', async () => {
      const props = buildProps({ focusedAnnotation: new FileAttachmentAnnotation() });
      await findButton(props, DataElements.FILE_ATTACHMENT_DOWNLOAD).onClick();

      expect(saveAs).toHaveBeenCalledWith('blob', 'file.pdf');
    });

    it('should open the audio playback popup when play sound is clicked', () => {
      const focusedAnnotation = new SoundAnnotation();
      const props = buildProps({ focusedAnnotation });
      findButton(props, DataElements.PLAY_SOUND_BUTTON).onClick();

      expect(actions.setActiveSoundAnnotation).toHaveBeenCalledWith(focusedAnnotation);
      expect(actions.openElement).toHaveBeenCalledWith('audioPlaybackPopup');
    });

    it('should not show play sound when multiple annotations are selected', () => {
      const focusedAnnotation = new SoundAnnotation();
      const props = buildProps({ focusedAnnotation, selectedAnnotations: [focusedAnnotation, new GenericAnnotation()] });

      expect(findButton(props, DataElements.PLAY_SOUND_BUTTON)).toBeUndefined();
    });

    it('should not open inline commenting when the notes panel is already open', () => {
      const props = buildProps({ isNotesPanelOpen: true });
      findButton(props, DataElements.COMMENT_BUTTON).onClick();

      expect(actions.openElement).not.toHaveBeenCalledWith(DataElements.INLINE_COMMENT_POPUP);
      expect(props.closePopup).toHaveBeenCalled();
    });

    it('should open the attachment in a new tab when view file is clicked', async () => {
      const tabManager = { addTab: jest.fn(), setActiveTab: jest.fn() };
      const props = buildProps({
        focusedAnnotation: new FileAttachmentAnnotation(),
        isMultiTab: true,
        tabManager,
        tabs: [],
      });
      await findButton(props, DataElements.VIEW_FILE_BUTTON).onClick();

      expect(tabManager.addTab).toHaveBeenCalledWith('fileData', expect.objectContaining({ filename: 'file.pdf' }));
    });

    it('should switch to the existing tab instead of adding one when view file is clicked and the attachment is already open', async () => {
      const tabManager = { addTab: jest.fn(), setActiveTab: jest.fn() };
      const props = buildProps({
        focusedAnnotation: new FileAttachmentAnnotation(),
        isMultiTab: true,
        tabManager,
        tabs: [{ id: 7, options: { filename: 'file.pdf' } }],
      });
      await findButton(props, DataElements.VIEW_FILE_BUTTON).onClick();

      expect(tabManager.setActiveTab).toHaveBeenCalledWith(7, true);
      expect(tabManager.addTab).not.toHaveBeenCalled();
    });
  });
});
