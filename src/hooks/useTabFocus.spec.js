import { renderHook } from '@testing-library/react-hooks';
import useTabFocus from './useTabFocus';
import core from 'core';
import getRootNode from 'helpers/getRootNode';

jest.mock('react-redux', () => ({
  useSelector: jest.fn(() => 1),
}));

jest.mock('core', () => ({
  __esModule: true,
  default: {
    getDocumentViewer: jest.fn(),
  },
}));

jest.mock('helpers/getRootNode', () => jest.fn());

describe('useTabFocus', () => {
  let host;
  let shadowRoot;

  beforeEach(() => {
    host = document.createElement('div');
    shadowRoot = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    getRootNode.mockReturnValue(shadowRoot);
  });

  afterEach(() => {
    document.body.removeChild(host);
    jest.clearAllMocks();
  });

  it('does not prevent Tab from leaving a page in a Web Component', () => {
    const viewerElement = document.createElement('div');
    const pageContainer = document.createElement('div');
    const pageControl = document.createElement('button');
    const pageText = document.createElement('div');
    pageContainer.id = 'pageContainer1';
    pageText.id = 'pageText1';
    pageText.tabIndex = 0;
    pageControl.style.position = 'fixed';
    pageText.style.position = 'fixed';
    pageContainer.append(pageControl, pageText);
    viewerElement.appendChild(pageContainer);
    shadowRoot.appendChild(viewerElement);

    core.getDocumentViewer.mockReturnValue({
      getViewerElement: () => viewerElement,
      getDisplayModeManager: () => ({
        getDisplayMode: () => ({ getVisiblePages: () => [1] }),
      }),
    });

    pageControl.focus();
    const pageTextFocusSpy = jest.spyOn(pageText, 'focus');
    renderHook(() => useTabFocus());

    const event = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    window.dispatchEvent(event);

    expect(document.activeElement).toBe(host);
    expect(event.defaultPrevented).toBe(false);
    expect(pageTextFocusSpy).not.toHaveBeenCalled();
  });

  it('should redirect forward Tab from the document container to the current page reading order node', () => {
    const beforeButton = document.createElement('button');
    const viewerElement = document.createElement('div');
    const pageContainer = document.createElement('div');
    const documentContainer = document.createElement('div');
    const pageText = document.createElement('div');
    pageContainer.id = 'pageContainer1';
    documentContainer.className = 'document';
    documentContainer.tabIndex = 0;
    pageText.id = 'pageText1';
    pageText.tabIndex = 0;
    beforeButton.style.position = 'fixed';
    documentContainer.style.position = 'fixed';
    pageText.style.position = 'fixed';
    pageContainer.append(documentContainer, pageText);
    viewerElement.appendChild(pageContainer);
    shadowRoot.append(beforeButton, viewerElement);

    core.getDocumentViewer.mockReturnValue({
      getViewerElement: () => viewerElement,
      getDisplayModeManager: () => ({
        getDisplayMode: () => ({ getVisiblePages: () => [1] }),
      }),
    });

    documentContainer.focus();
    const pageTextFocusSpy = jest.spyOn(pageText, 'focus');
    renderHook(() => useTabFocus());

    const event = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(pageTextFocusSpy).toHaveBeenCalled();
  });

  it('should never redirect focus for Shift+Tab, even from the document container', () => {
    // The redirect's own trigger conditions (active element is .document, or landing on a pageText
    // node) must never cause a Shift+Tab redirect, or the viewer becomes a focus trap on the way out.
    const beforeButton = document.createElement('button');
    const viewerElement = document.createElement('div');
    const pageContainer = document.createElement('div');
    const documentContainer = document.createElement('div');
    const pageText = document.createElement('div');
    pageContainer.id = 'pageContainer1';
    documentContainer.className = 'document';
    documentContainer.tabIndex = 0;
    pageText.id = 'pageText1';
    pageText.tabIndex = 0;
    beforeButton.style.position = 'fixed';
    documentContainer.style.position = 'fixed';
    pageText.style.position = 'fixed';
    pageContainer.append(documentContainer, pageText);
    viewerElement.appendChild(pageContainer);
    shadowRoot.append(beforeButton, viewerElement);

    core.getDocumentViewer.mockReturnValue({
      getViewerElement: () => viewerElement,
      getDisplayModeManager: () => ({
        getDisplayMode: () => ({ getVisiblePages: () => [1] }),
      }),
    });

    documentContainer.focus();
    const pageTextFocusSpy = jest.spyOn(pageText, 'focus');
    renderHook(() => useTabFocus());

    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, cancelable: true });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(pageTextFocusSpy).not.toHaveBeenCalled();
  });
});