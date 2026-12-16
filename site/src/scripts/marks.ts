/** Module：阅读原文标记。Flow：选区中的文本节点 → 逐段标记 → 可独立清除的用户高亮。
 * Invariants：不改写句子容器，不影响判分后的证据定位。 */

/** Function：处理跨句、跨段与重复选择。In：阅读面板和双语函数。Out：清除标记的操作。
 * Side Effects：仅变更文章内文本节点与提示，保留选区以外的已有标记。 */
export function markPassage(panel: HTMLElement, t: (zh: string, en: string) => string) {
  const body = panel.querySelector<HTMLElement>('#passage-text')!;
  const help = panel.querySelector<HTMLElement>('#mark-help')!;
  const highlight = panel.querySelector<HTMLButtonElement>('#highlight')!;
  const clear = panel.querySelector<HTMLButtonElement>('#erase')!;

  /** Function：将选中部分按文本节点切开，避免选区跨标签时包裹失败。In：当前选区。Out：无。Side Effects：插入 mark。 */
  function apply() {
    const selection = document.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    if (!range || !body.contains(range.commonAncestorContainer) || !range.toString().trim()) {
      help.textContent = t('先选中原文，再点「高亮」或按 H。', 'Select some text, then click Highlight or press H.');
      return;
    }
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    const slices: Range[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (!range.intersectsNode(node) || node.parentElement?.closest('mark')) continue;
      const part = document.createRange();
      part.setStart(node, range.startContainer === node ? range.startOffset : 0);
      part.setEnd(node, range.endContainer === node ? range.endOffset : node.length);
      if (part.toString().trim()) slices.push(part);
    }
    for (const part of slices) part.surroundContents(document.createElement('mark'));
    selection?.removeAllRanges();
    clear.disabled = false;
    help.textContent = '';
  }
  /** Function：清除个人高亮。In：无。Out：无。Side Effects：合并断开的文本，保留判分证据。 */
  function erase() {
    for (const mark of body.querySelectorAll('mark')) mark.replaceWith(mark.textContent!);
    body.normalize();
    help.textContent = '';
    clear.disabled = true;
  }
  highlight.onmousedown = event => event.preventDefault();
  highlight.onclick = apply;
  body.onkeydown = event => {
    if (!event.ctrlKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === 'h') apply();
  };
  clear.onclick = erase;
  return erase;
}
