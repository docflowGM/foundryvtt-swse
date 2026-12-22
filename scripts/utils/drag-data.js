/** Foundry drag payload of an event through the V13+ TextEditor namespace (the bare `TextEditor` global is deprecated); null without an editor. */
export function getDragEventData(event) {
  const editor = globalThis.foundry?.applications?.ux?.TextEditor;
  return (editor?.implementation ?? editor)?.getDragEventData?.(event) ?? null;
}
