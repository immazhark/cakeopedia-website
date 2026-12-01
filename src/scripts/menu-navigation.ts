// Only an unmodified activation in the current browsing context should dismiss the menu.
export function navigatesHere(event: Pick<MouseEvent,'defaultPrevented'|'button'|'altKey'|'ctrlKey'|'metaKey'|'shiftKey'>, target: string, download: boolean): boolean {
  return !event.defaultPrevented && event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && (!target || target.toLowerCase() === '_self') && !download;
}
