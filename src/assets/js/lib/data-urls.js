// Builds the URLs the browser fetches for each data feed. Each feed has its own
// `source`: "fixture" reads a local sample file (development only), "live" reads
// Google, and "off" (calendar and prayer) fetches nothing.

// Prefixes a root-relative path with the site's base path, so the site still works
// when hosted under a subfolder (GitHub Pages project sites). Absolute and
// protocol-relative URLs pass through untouched.
export function withBase(path, basePath) {
  if (!basePath || basePath === "/" || !path.startsWith("/") || path.startsWith("//")) {
    return path;
  }
  return basePath.replace(/\/+$/, "") + path;
}

function require(value, name, feed) {
  if (!value) {
    throw new Error(`${feed}.${name} is required when ${feed}.source is "live"`);
  }
  return value;
}

// Google Sheets "File > Share > Publish to web" gives a link containing
// /d/e/<publishedId>/pubhtml. The same id serves CSV from /pub?output=csv, and
// that endpoint sends CORS headers, unlike the /export URL for the raw sheet id.
function publishedCsvUrl(publishedId, gid) {
  return `https://docs.google.com/spreadsheets/d/e/${encodeURIComponent(publishedId)}/pub?gid=${encodeURIComponent(gid)}&single=true&output=csv`;
}

export function announcementsCsvUrl(config) {
  if (config.source === "fixture") {
    return config.fixtureUrl;
  }
  const publishedId = require(config.publishedId, "publishedId", "announcements");
  return publishedCsvUrl(publishedId, config.gid || "0");
}

// The prayer wall reads a Google Doc as plain text. The doc must be shared
// "Anyone with the link: Viewer"; Google's export endpoint sends CORS headers.
// "off" means the doc is not ready: no fetch, the page says "coming soon".
export function prayerDocUrl(config) {
  if (config.source === "off") {
    return null;
  }
  if (config.source === "fixture") {
    return config.fixtureUrl;
  }
  const docId = require(config.docId, "docId", "prayer");
  return `https://docs.google.com/document/d/${encodeURIComponent(docId)}/export?format=txt`;
}

// "off" means no calendar is connected yet: no fetch, the pages show "no upcoming events".
export function calendarEventsUrl(config, now) {
  if (config.source === "off") {
    return null;
  }
  if (config.source === "fixture") {
    return config.fixtureUrl;
  }
  const calendarId = require(config.calendarId, "calendarId", "calendar");
  const apiKey = require(config.apiKey, "apiKey", "calendar");
  const params = new URLSearchParams({
    key: apiKey,
    timeMin: now.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "50",
  });
  return `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`;
}
