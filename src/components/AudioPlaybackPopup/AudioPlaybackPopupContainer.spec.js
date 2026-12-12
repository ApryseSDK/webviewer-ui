import React from 'react';
import { render } from '@testing-library/react';
import AudioPlaybackPopupContainer from './AudioPlaybackPopupContainer';

// The audio popup itself is already covered by AudioPlaybackPopup.spec.js; mocking it here
// keeps this test focused on the container's own rendering (and its nodeRef wiring for Draggable).
jest.mock('./AudioPlaybackPopup', () => () => null);
jest.mock('src/hooks/useOnClickPrepareSoundAnnotation', () => jest.fn());
jest.mock('hooks/useCore', () => () => ({
  core: {
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  },
}));

// Records the props react-draggable was given, without react-draggable's own DOM-manipulation
// logic (which findDOMNode-free jsdom tests don't need here); still renders children so the
// popup's own ref actually attaches to a real DOM node below. Wrapped in forwardRef since the
// real Draggable (a class component) accepts the container's own `ref={draggableRef}`.
const mockDraggable = jest.fn(({ children }) => children);
jest.mock('react-draggable', () => {
  const { forwardRef } = require('react');
  const MockDraggable = forwardRef((props, ref) => mockDraggable({ ...props, ref }));
  MockDraggable.displayName = 'MockDraggable';
  return {
    __esModule: true,
    default: MockDraggable,
  };
});

const mockInitialState = {
  viewer: {
    openElements: { audioPlaybackPopup: true },
  },
};

const TestAudioPlaybackPopupContainer = withProviders(AudioPlaybackPopupContainer, mockInitialState);

describe('AudioPlaybackPopupContainer', () => {
  it('Should pass Draggable a nodeRef pointing at its own popup DOM node when no popupRef is supplied', () => {
    const { container } = render(<TestAudioPlaybackPopupContainer />);

    const popupElement = container.querySelector('[data-element="audioPlaybackPopup"]');
    expect(popupElement).not.toBeNull();

    const { nodeRef } = mockDraggable.mock.calls[0][0];
    expect(nodeRef.current).toBe(popupElement);
  });
});
