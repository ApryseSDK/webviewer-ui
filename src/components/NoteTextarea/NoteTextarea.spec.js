import React, { useState } from 'react';
import { flushSync } from 'react-dom';
import { act, render, screen } from '@testing-library/react';
import NoteContext from 'components/Note/Context';
import NoteTextarea from './NoteTextarea';

// Wraps the real flushSync so tests can assert when the component uses it.
jest.mock('react-dom', () => {
  const actual = jest.requireActual('react-dom');
  return { ...actual, flushSync: jest.fn(actual.flushSync) };
});

// Captures the props NoteTextarea hands to CommentTextarea so the test can play the role of Quill.
let mockTextareaProps;
jest.mock('./CommentTextarea/CommentTextarea', () => {
  const React = require('react');
  const MockCommentTextarea = React.forwardRef((props, ref) => {
    mockTextareaProps = props;
    // NoteTextarea only forwards changes once the editor ref has been attached.
    React.useImperativeHandle(ref, () => ({ editor: undefined }));
    return null;
  });
  MockCommentTextarea.displayName = 'MockCommentTextarea';
  return { __esModule: true, default: MockCommentTextarea };
});

jest.mock('react-redux', () => ({
  useSelector: jest.fn(() => [[], false]),
  shallowEqual: jest.fn(),
}));

// NoteTextarea expects a callback ref and invokes it with the editor element.
const noopRef = () => {};

const Harness = () => {
  const [value, setValue] = useState('');
  return (
    <NoteContext.Provider value={{ resize: jest.fn() }}>
      <NoteTextarea ref={noopRef} value={value} onChange={setValue} onSubmit={jest.fn()} />
      <div data-testid='parent-value'>{value}</div>
    </NoteContext.Provider>
  );
};

describe('NoteTextarea', () => {
  beforeEach(() => {
    mockTextareaProps = undefined;
    flushSync.mockClear();
  });

  it('should propagate editor changes to the parent synchronously so ReactQuill never receives a stale value', () => {
    render(<Harness />);

    // Quill fires text-change from its own DOM listeners, outside any React batch.
    // The parent must already reflect the new content when the call returns; otherwise the next
    // render would hand ReactQuill an older value and it would reset the editor.
    mockTextareaProps.onChange('<p>a</p>', { ops: [] }, 'user', undefined);

    expect(screen.getByTestId('parent-value').textContent).toBe('<p>a</p>');
  });

  it('should only flush synchronously for user-typed changes', () => {
    render(<Harness />);

    act(() => {
      mockTextareaProps.onChange('<p>typed</p>', { ops: [] }, 'user', undefined);
    });
    expect(flushSync).toHaveBeenCalledTimes(1);

    // Programmatic changes can fire from effects, where flushSync is not allowed, so they skip it.
    act(() => {
      mockTextareaProps.onChange('<p>from api</p>', { ops: [] }, 'api', undefined);
    });
    expect(flushSync).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('parent-value').textContent).toBe('<p>from api</p>');
  });
});
