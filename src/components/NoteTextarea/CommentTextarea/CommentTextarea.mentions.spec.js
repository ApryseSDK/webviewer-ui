import React from 'react';
import { render } from '@testing-library/react';
import CommentTextarea from './CommentTextarea';

// Captures the modules prop so the test can call the mention renderItem that CommentTextarea registers.
let mockQuillModules;
jest.mock('react-quill-new', () => {
  const React = require('react');
  const MockQuill = { register: jest.fn() };
  const MockReactQuill = React.forwardRef((props, ref) => {
    mockQuillModules = props.modules;
    return React.createElement('div', { 'data-testid': 'quill-editor' });
  });
  MockReactQuill.displayName = 'MockReactQuill';
  return { __esModule: true, default: MockReactQuill, Quill: MockQuill };
});

jest.mock('quill-mention', () => ({
  Mention: class {},
  MentionBlot: class {},
}));

jest.mock('helpers/quillModules', () => ({
  CustomKeyboard: class {},
  BlurInputModule: class {},
  QuillPasteExtra: class {},
}));

// CommentTextarea only reads boolean flags from the store, so every selector can return false.
jest.mock('react-redux', () => ({
  useSelector: jest.fn(() => false),
}));

describe('CommentTextarea mention rendering', () => {
  let alertSpy;

  beforeEach(() => {
    alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it('should render a malicious email as plain text and never create markup from it', () => {
    const maliciousEmail = '<svg><svg/onload=alert(1)>';

    render(
      <CommentTextarea
        userData={[{ id: 'johndoe@gmail.com', value: 'John Doe', email: maliciousEmail }]}
        onChange={jest.fn()}
        t={(key) => key}
      />
    );

    const item = mockQuillModules.mention.renderItem({ value: 'John Doe', email: maliciousEmail });

    // The email is assigned through innerText, so no markup is parsed from it. jsdom does not implement
    // innerText rendering, so the visible text itself is only checked in a real browser.
    expect(item.querySelector('svg')).toBeNull();
    expect(item.querySelector('p.email').children).toHaveLength(0);
    expect(alertSpy).not.toHaveBeenCalled();
  });
});
