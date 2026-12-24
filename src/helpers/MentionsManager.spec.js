import mentionsManager, { MentionsManager } from './MentionsManager';

describe('MentionsManager mention text', () => {
  it('should turn a mention followed by formatted text into the markup and back into the display text and ids', () => {
    const deltas = [
      { insert: { mention: { denotationChar: '@', value: 'John Doe', id: 'johndoe@gmail.com' } } },
      { insert: ' bold text', attributes: { bold: true } },
    ];

    const formatted = mentionsManager.getFormattedTextFromDeltas(deltas);
    expect(formatted).toBe('@[John Doe](johndoe@gmail.com) bold text');

    const { plainTextValue, ids } = mentionsManager.extractMentionDataFromStr(formatted);
    expect(plainTextValue).toBe('@John Doe bold text');
    expect(ids).toEqual(['johndoe@gmail.com']);
  });

  it('should report that deltas contain a mention only when a mention insert is present', () => {
    expect(mentionsManager.doesDeltaContainMention([{ insert: 'plain text' }])).toBeFalsy();
    expect(mentionsManager.doesDeltaContainMention([
      { insert: { mention: { denotationChar: '@', value: 'John Doe', id: 'johndoe@gmail.com' } } },
    ])).toBeTruthy();
  });
});

describe('MentionsManager mention events', () => {
  const userData = [{ id: 'johndoe@gmail.com', value: 'John Doe' }];

  // Builds an annotation whose contents mention John Doe, as stored by the Notes panel.
  const createAnnotation = (id, contents) => ({
    Id: id,
    getContents: () => contents,
    getCustomData: () => JSON.stringify({ ids: ['johndoe@gmail.com'] }),
  });

  const createManager = () => {
    const manager = new MentionsManager();
    // initialize() normally sets this state; set it directly to avoid the store and annotation manager.
    manager.events = {};
    manager.idMentionDataMap = {};
    manager.allowedTrailingCharacters = [' ', '\n'];
    manager.getUserData = () => userData;
    return manager;
  };

  it('should emit mentionChanged with add when a new annotation with a mention is added', () => {
    const manager = createManager();
    const handler = jest.fn();
    manager.on('mentionChanged', handler);

    manager.handleAnnotationsAdded([createAnnotation('annot-1', '@John Doe hello')]);

    expect(handler).toHaveBeenCalledWith([expect.objectContaining({ id: 'johndoe@gmail.com', annotId: 'annot-1' })], 'add');
  });

  it('should not emit mentionChanged for imported annotations', () => {
    const manager = createManager();
    const handler = jest.fn();
    manager.on('mentionChanged', handler);

    manager.handleAnnotationsAdded([createAnnotation('annot-1', '@John Doe hello')], true);

    expect(handler).not.toHaveBeenCalled();
  });
});
