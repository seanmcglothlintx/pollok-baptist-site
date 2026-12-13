// Turns the prayer wall Google Doc (fetched as plain text) into the list shown on
// /prayer/. Staff type one person per line: "Name - Request". The name ends at the
// first spaced hyphen or any en/em dash, so hyphenated names stay whole. Blank
// lines are skipped, list bullets are stripped, and the doc's order is kept.

const SEPARATOR = /\s+-\s+|\s*[–—]\s*/;
const BULLET = /^[*•●○■▪-]\s+/;

export function parsePrayerDoc(text) {
  const result = [];
  const lines = (text || "").replace(/^﻿/, "").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim().replace(BULLET, "");
    if (line === "") {
      continue;
    }
    const match = SEPARATOR.exec(line);
    if (match === null) {
      result.push({ name: line, request: "" });
      continue;
    }
    const name = line.slice(0, match.index).trim();
    const request = line.slice(match.index + match[0].length).trim();
    if (name === "") {
      continue;
    }
    result.push({ name, request });
  }
  return result;
}
