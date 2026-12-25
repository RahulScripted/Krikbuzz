/** Any part of the app can ask the floating assistant to open itself. */
export const OPEN_ASSISTANT = 'krikbuzz:assistant-open';

export function openAssistant(): void {
  window.dispatchEvent(new Event(OPEN_ASSISTANT));
}
