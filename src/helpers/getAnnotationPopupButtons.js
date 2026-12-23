import DataElements from 'constants/dataElement';
import * as buttonBehavior from './annotationPopupButtonBehavior';

const { Annotations } = window.Core;

const getLabelAndTitle = (isRightClickMenu, label) => ({
  label: isRightClickMenu ? label : '',
  title: !isRightClickMenu ? label : '',
});

// Returns the value if it's not a function, otherwise calls the function with the given context and returns the result.
const getValue = (value, ctx) => (typeof value === 'function' ? value(ctx) : value);

/**
 * Array of button objects in display order.
 * To add a new button, write its canShowX predicate and onX handler
 * in annotationPopupButtonBehavior.js, then add an entry here.
 * @ignore
 */
const BUTTON_DEFINITIONS = [
  { dataElement: DataElements.VIEW_FILE_BUTTON, img: 'icon-view', label: 'action.viewFile', canShow: buttonBehavior.canShowViewFile, onClick: buttonBehavior.onViewFile },
  {
    dataElement: DataElements.COMMENT_BUTTON,
    img: ({ isDateFreeTextCanEdit }) => (isDateFreeTextCanEdit ? 'icon-tool-fill-and-sign-calendar' : 'icon-header-chat-line'),
    label: ({ isDateFreeTextCanEdit }) => (isDateFreeTextCanEdit ? 'action.changeDate' : 'action.comment'),
    canShow: buttonBehavior.canShowComment,
    onClick: buttonBehavior.onComment,
  },
  { dataElement: DataElements.STYLE_EDIT_BUTTON, img: 'icon-menu-style-line', label: 'action.style', canShow: buttonBehavior.canShowEditStyle, onClick: buttonBehavior.onEditStyle },
  { dataElement: DataElements.CONTENT_EDIT_BUTTON, img: 'ic_edit_page_24px', label: 'action.edit', canShow: buttonBehavior.canShowContentEdit, onClick: buttonBehavior.onContentEdit },
  {
    dataElement: DataElements.CLEAR_SIGNATURE_BUTTON,
    img: 'icon-delete-line',
    canShow: buttonBehavior.canShowClearSignature,
    onClick: buttonBehavior.onClearSignature,
    getProps: ({ isReadOnlySignature, isRightClickMenu }) => {
      let title = '';
      if (isReadOnlySignature) {
        title = 'action.readOnlySignature';
      } else if (!isRightClickMenu) {
        title = 'action.clearSignature';
      }
      return {
        label: !isReadOnlySignature && isRightClickMenu ? 'action.clearSignature' : '',
        title,
        isNotClickableSelector: () => isReadOnlySignature,
      };
    },
  },
  { dataElement: DataElements.REDACT_BUTTON, img: 'ic_check_black_24px', label: 'action.apply', canShow: buttonBehavior.canShowRedact, onClick: buttonBehavior.onRedact },
  { dataElement: DataElements.GROUP_BUTTON, img: 'group-annotations-icon', label: 'action.group', canShow: buttonBehavior.canShowGroup, onClick: buttonBehavior.onGroup },
  { dataElement: DataElements.UNGROUP_BUTTON, img: 'ungroup-annotations-icon', label: 'action.ungroup', canShow: buttonBehavior.canShowUngroup, onClick: buttonBehavior.onUngroup },
  { dataElement: DataElements.OPEN_ALIGNMENT_BUTTON, img: 'ic-alignment-main', label: 'alignmentPopup.alignment', canShow: buttonBehavior.canShowAlign, onClick: buttonBehavior.onAlign },
  { dataElement: DataElements.FORM_FIELD_EDIT_BUTTON, img: 'icon-edit-form-field', label: 'action.formFieldEdit', canShow: buttonBehavior.canShowFormField, onClick: buttonBehavior.onFormField },
  { dataElement: DataElements.ANNOTATION_DELETE_BUTTON, img: 'icon-delete-line', label: 'action.delete', canShow: buttonBehavior.canShowDelete, onClick: buttonBehavior.onDelete },
  { dataElement: DataElements.CALIBRATION_POPUP_BUTTON, img: 'calibrate', label: 'action.calibrate', canShow: buttonBehavior.canShowCalibrate, onClick: buttonBehavior.onCalibrate },
  {
    dataElement: DataElements.LINK_BUTTON,
    img: ({ hasAssociatedLink }) => (hasAssociatedLink ? 'icon-tool-unlink' : 'icon-tool-link'),
    label: 'tool.Link',
    canShow: buttonBehavior.canShowLink,
    onClick: buttonBehavior.onLink,
  },
  { dataElement: DataElements.FILE_ATTACHMENT_DOWNLOAD, img: 'icon-download', label: 'action.fileAttachmentDownload', canShow: buttonBehavior.canShowFileDownload, onClick: buttonBehavior.onFileDownload },
  { dataElement: DataElements.PLAY_SOUND_BUTTON, img: 'ic_play_24px', label: 'action.playAudio', canShow: buttonBehavior.canShowPlaySound, onClick: buttonBehavior.onPlaySound },
];

// Builds the values shared by the canShow predicates and click handlers, computed once per call.
const buildContext = (params) => {
  const { core, focusedAnnotation, focusedAnnotationStyle, selectedAnnotations, isFocusedAnnotationSelected, activeDocumentViewerKey } = params;
  const numberOfGroups = core.getNumberOfGroups(selectedAnnotations, activeDocumentViewerKey);
  const isSignatureWidget = focusedAnnotation instanceof Annotations.SignatureWidgetAnnotation;

  return {
    ...params,
    selectedAnnotations,
    annotManager: core.getAnnotationManager(activeDocumentViewerKey),
    areMultipleAnnotationsSelected: selectedAnnotations.length > 1,
    canGroup: numberOfGroups > 1,
    canUngroup: numberOfGroups === 1 && selectedAnnotations.length > 1 && isFocusedAnnotationSelected,
    hasStyle: !!focusedAnnotationStyle && Object.keys(focusedAnnotationStyle).length > 0,
    isAppearanceSignature: isSignatureWidget && focusedAnnotation.isSignedByAppearance(),
    isReadOnlySignature: isSignatureWidget && focusedAnnotation.fieldFlags.get(Annotations.WidgetFlags.READ_ONLY),
    isDateFreeTextCanEdit: focusedAnnotation instanceof Annotations.FreeTextAnnotation
      && !!focusedAnnotation.getDateFormat?.()
      && core.canModifyContents(focusedAnnotation, activeDocumentViewerKey),
  };
};

export default function getAnnotationPopupButtons(params) {
  const ctx = buildContext(params);

  return BUTTON_DEFINITIONS
    .filter((definition) => definition.canShow(ctx))
    .map((definition) => ({
      key: definition.dataElement,
      dataElement: definition.dataElement,
      img: getValue(definition.img, ctx),
      onClick: () => definition.onClick(ctx),
      ...getLabelAndTitle(ctx.isRightClickMenu, getValue(definition.label, ctx)),
      ...definition.getProps?.(ctx),
    }));
}
