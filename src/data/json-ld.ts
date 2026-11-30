// Serialize JSON for the HTML script-data context, not as ordinary HTML text.
// JSON escapes preserve the exact values when parsed while removing literal markup delimiters.
export function serializeJsonLd(value: object): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/gu, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4,'0'));
}
