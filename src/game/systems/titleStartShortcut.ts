type ShortcutKey = Pick<KeyboardEvent, 'code' | 'repeat' | 'defaultPrevented' |
  'isComposing' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>;

// A focused button (including Dev) must keep its own native keyboard action.
export function isTitleStartShortcut(key: ShortcutKey, hasInteractiveFocus: boolean): boolean {
  return !hasInteractiveFocus && !key.defaultPrevented && !key.repeat && !key.isComposing &&
    !key.ctrlKey && !key.metaKey && !key.altKey && !key.shiftKey &&
    (key.code === 'Enter' || key.code === 'Space' || key.code === 'NumpadEnter');
}
