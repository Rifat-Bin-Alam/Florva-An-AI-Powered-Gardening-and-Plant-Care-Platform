/**
 * Escape special regular expression characters before constructing a RegExp from user input.
 */
export const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};
