import { stripVTControlCharacters } from 'node:util';

const ESC = 0x1b;
const BEL = 0x07;
const C1_CSI = 0x9b;

/** Index just past a CSI sequence whose parameters start at `i`. */
function skipCsi(s: string, i: number): number {
  while (i < s.length) {
    const c = s.codePointAt(i) ?? 0;
    i++;
    if (c >= 0x40 && c <= 0x7e) break; // final byte
  }
  return i;
}

/** Index just past a string sequence (OSC/DCS/...) ended by BEL or ESC \. */
function skipStringSequence(s: string, i: number): number {
  while (i < s.length) {
    const c = s.codePointAt(i);
    if (c === BEL) return i + 1;
    if (c === ESC && s[i + 1] === '\\') return i + 2;
    i++;
  }
  return i;
}

/**
 * Remove ANSI escape sequences with a plain scan (no control-character
 * regex). Bun's node:util stripVTControlCharacters stopped removing OSC
 * sequences ended by BEL (terminal-title updates from npm), so CSI and
 * OSC/DCS/PM/APC are handled here and the result is passed through
 * stripVTControlCharacters for anything left.
 */
export function stripAnsi(input: string): string {
  let out = '';
  let i = 0;
  while (i < input.length) {
    const c = input.codePointAt(i);
    if (c === C1_CSI) {
      i = skipCsi(input, i + 1);
    } else if (c === ESC) {
      const next = input[i + 1];
      if (next === '[') i = skipCsi(input, i + 2);
      else if (next === ']' || next === 'P' || next === '^' || next === '_' || next === 'X') {
        i = skipStringSequence(input, i + 2);
      } else i += 2; // two-character escape, e.g. ESC c
    } else {
      out += input[i];
      i++;
    }
  }
  return stripVTControlCharacters(out);
}
