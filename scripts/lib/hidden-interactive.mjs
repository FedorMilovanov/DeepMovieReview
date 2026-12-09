// Conservative DOM diagnostic, not a replacement for axe or native AT.
// Keep programmatically focusable nodes; exempt only explicitly decorative media.
export function hiddenInteractiveNodes(document) {
  return Array.from(document.querySelectorAll('a, button, input, select, textarea, video[controls], audio[controls], [tabindex], [contenteditable="true"]'))
    .filter(node => {
      if (!node.closest('[aria-hidden="true"]')) return false;
      const decorativeMedia = node.matches('video, audio') &&
        node.getAttribute('aria-hidden') === 'true' &&
        node.getAttribute('tabindex') === '-1' &&
        !node.hasAttribute('controls') && !node.hasAttribute('contenteditable');
      return !decorativeMedia;
    });
}
