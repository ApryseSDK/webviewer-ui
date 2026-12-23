import React, { useEffect } from 'react';
import AnnotationPopup from './AnnotationPopup';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import getAnnotationStyles from 'src/helpers/getAnnotationStyles';
import core from 'core';
import { BASIC_PALETTE } from 'constants/commonColors';
import initialState from 'src/redux/initialState';
import { disableRtlModeParameters, mobileStoryParameters } from 'helpers/storybookParams';
import DataElements from 'constants/dataElement';
import AnnotationPopupContainer from './AnnotationPopupContainer';
const noop = () => { };

export default {
  title: 'Components/AnnotationPopup',
  component: AnnotationPopup,
};

const mockInitialState = {
  viewer: {
    disabledElements: {},
    customElementOverrides: {},
    modularPopups: initialState.viewer.modularPopups,
    genericPanels: [],
    customPanels: [],
    unreadAnnotationIdSet: new Set(),
    colorMap: [{ colorMapKey: () => BASIC_PALETTE[0] }],
    openElements: {
      annotationPopup: true,
      stylePopupTextStyleContainer: false,
    },
    activeDocumentViewerKey: 1,
  },
  featureFlags: {
    customizableUI: true,
  },
};

const mockAnnotation = {
  Author: 'Mikel Landa',
  getReplies: () => [],
  getStatus: () => '',
  isReply: () => false,
  getAssociatedNumber: () => 1,
  getContents: noop,
  getCustomData: () => '',
  getAttachments: noop,
  getRichTextStyle: noop,
  ToolName: '',
  Opacity: 1,
  StrokeThickness: 1,
  isContentEditPlaceholder: () => false,
};

// Mirrors getAnnotationPopupButtons: vertical (right-click) menus show a text label, horizontal ones show a title tooltip.
const makeButtons = (isRightClickMenu, ...keys) => {
  const makeButton = (key, dataElement, img, text, onClick = noop) => ({
    key,
    dataElement,
    img,
    label: isRightClickMenu ? text : '',
    title: isRightClickMenu ? '' : text,
    onClick,
  });
  return keys.map((key) => ({
    comment: makeButton('comment', DataElements.COMMENT_BUTTON, 'icon-header-chat-line', 'action.comment', () => console.log('Comment')),
    style: makeButton('style', DataElements.STYLE_EDIT_BUTTON, 'icon-menu-style-line', 'action.style'),
    link: makeButton('link', DataElements.LINK_BUTTON, 'icon-tool-link', 'tool.Link', () => console.log('Link')),
    delete: makeButton('delete', DataElements.ANNOTATION_DELETE_BUTTON, 'icon-delete-line', 'action.delete', () => console.log('Delete')),
    clearSignature: makeButton('clearSignature', DataElements.CLEAR_SIGNATURE_BUTTON, 'icon-delete-line', 'action.clearSignature'),
  }[key]));
};

const basicHorizontalProps = {
  isOpen: true,
  isRightClickMenu: false,
  isFocusTrapLocked: true,
  position: { top: 0, left: 0 },
  buttons: makeButtons(false, 'comment', 'style', 'link', 'delete'),
};


export const BasicHorizontal = () => {
  return (
    <Provider store={configureStore({ reducer: () => mockInitialState })}>
      <AnnotationPopup {...basicHorizontalProps} />
    </Provider>
  );
};

const basicVerticalProps = {
  ...basicHorizontalProps,
  isRightClickMenu: true,
  buttons: makeButtons(true, 'comment', 'style', 'link', 'delete'),
};

export const BasicVertical = () => {
  return (
    <Provider store={configureStore({ reducer: () => mockInitialState })}>
      <AnnotationPopup {...basicVerticalProps} />
    </Provider>
  );
};

BasicVertical.parameters = disableRtlModeParameters;

export const IsReadOnlyMode = (props) => {
  core.getIsReadOnly = () => true;
  let annotationProps;
  if (Object.keys(props).length) {
    annotationProps = props;
  } else {
    annotationProps = basicHorizontalProps;
  }

  return (
    <Provider store={configureStore({ reducer: () => mockInitialState })}>
      <AnnotationPopup {...annotationProps} />
    </Provider>
  );
};

IsReadOnlyMode.parameters = disableRtlModeParameters;

const readOnlySignatureAnnotationProps = {
  isOpen: true,
  isRightClickMenu: false,
  isFocusTrapLocked: true,
  position: { top: 0, left: 0 },
  buttons: makeButtons(false, 'clearSignature'),
};

export const SignatureReadOnlyPopUp = () => {
  return (
    <Provider store={configureStore({ reducer: () => mockInitialState })}>
      <AnnotationPopup {...readOnlySignatureAnnotationProps} />
    </Provider>
  );
};

SignatureReadOnlyPopUp.parameters = disableRtlModeParameters;

const readOnlySignatureAnnotationPropsDisabled = {
  ...readOnlySignatureAnnotationProps,
  isRightClickMenu: true,
  buttons: makeButtons(true, 'clearSignature'),
};

export const SignatureReadOnlyDisablePopUp = () => {
  return (
    <Provider store={configureStore({ reducer: () => mockInitialState })}>
      <AnnotationPopup {...readOnlySignatureAnnotationPropsDisabled} />
    </Provider>
  );
};

SignatureReadOnlyDisablePopUp.parameters = disableRtlModeParameters;

export const CustomizedAnnotationPopup = () => {
  const stateWithMockedPopups = {
    viewer: {
      disabledElements: {},
      customElementOverrides: {},
      modularPopups: {
        ...initialState.viewer.modularPopups,
        annotationPopup: [
          { dataElement: 'viewFileButton', type: 'customButton', onClick: () => {}, img: 'icon-view', title: 'View File' },
          { dataElement: 'commentcustomButton', type: 'customButton', onClick: () => {}, img: 'icon-unposted-comment', title: 'Comment' },
          { dataElement: 'stylePanelToggle', type: 'toggleButton', img: 'icon-style-panel-toggle', title: 'Edit Style' },
          { dataElement: 'statefulButton',
            type: 'statefulButton',
            mount: () =>{},
            initialState: 'SinglePage',
            className: 'stateful-button',
            states: {
              SinglePage: {
                img: 'icon-header-page-manipulation-page-layout-single-page-line',
                onClick: (update) => {
                  update('DoublePage');
                },
                title: 'Single Page',
              },
              DoublePage: {
                img: 'icon-header-page-manipulation-page-layout-double-page-line',
                onClick: (update) => {
                  update('SinglePage');
                },
                title: 'Double Page',
              },
            },
          },
        ]
      },
      customPanels: [],
      unreadAnnotationIdSet: new Set(),
      colorMap: [{ colorMapKey: () => BASIC_PALETTE[0] }],
      openElements: {
        stylePopupTextStyleContainer: false,
      },
      activeDocumentViewerKey: 1,
    },
    featureFlags: {
      customizableUI: true,
    },
  };
  return (
    <Provider store={configureStore({ reducer: () => stateWithMockedPopups })}>
      <AnnotationPopup {...basicHorizontalProps} />
    </Provider>
  );
};

CustomizedAnnotationPopup.parameters = disableRtlModeParameters;

export const AnnotationPopupMobileWithMultipleSelectedAnnotations = () => {
  useEffect(() => {
    const originalGetSelectedAnnotations = core.getSelectedAnnotations;
    const originalGetNumberOfGroups = core.getNumberOfGroups;
    core.getSelectedAnnotations = () => [mockAnnotation, { ...mockAnnotation }];
    core.getNumberOfGroups = () => 2;
    return () => {
      core.getSelectedAnnotations = originalGetSelectedAnnotations;
      core.getNumberOfGroups = originalGetNumberOfGroups;
    };
  }, []);

  const props = {
    selectedAnnotations: [mockAnnotation, { ...mockAnnotation }],
    focusedAnnotation: mockAnnotation,
    canModify: true,
    focusedAnnotationStyle: {},
    isDatePickerOpen: false,
    setDatePickerOpen: () => {},
    isDatePickerMount: false,
    setDatePickerMount: () => {},
    hasAssociatedLink: false,
    includesFormFieldAnnotation: false,
    closePopup: () => {},
    widgetThatOpenedPopupRef: {},
  };
  return (
    <Provider store={configureStore({ reducer: (state = mockInitialState) => state })}>
      <AnnotationPopupContainer {...props} />
    </Provider>
  );
};

AnnotationPopupMobileWithMultipleSelectedAnnotations.parameters = {
  ...mobileStoryParameters,
  ...disableRtlModeParameters
};