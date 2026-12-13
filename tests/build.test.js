import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Eleventy from "@11ty/eleventy";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const EXPECTED_PAGES = ["/", "/about/", "/history/", "/events/", "/announcements/", "/prayer/", "/contact/", "/give/", "/404.html"];
const NAV_LABELS = ["Home", "About", "History", "Events", "Announcements", "Prayer", "Contact", "Give"];
const PLACEHOLDERS = ["$address$", "$phone$", "$email$", "Click to edit", "twitterforreplacement", "Link caption"];

function siteConfigOf(html) {
  const match = html.match(/<script type="application\/json" id="site-config">([\s\S]*?)<\/script>/);
  return JSON.parse(match[1]);
}

// Every root-relative URL in an href/src/content attribute or a CSS url(...),
// skipping protocol-relative "//host" URLs.
function rootRelativeUrls(html) {
  const found = [];
  const patterns = [/\s(?:href|src|content)="(\/(?!\/)[^"]*)"/g, /url\(['"]?(\/(?!\/)[^'")]*)/g];
  for (const pattern of patterns) {
    for (const m of html.matchAll(pattern)) {
      found.push(m[1]);
    }
  }
  return found;
}

describe("site build under a GitHub Pages subfolder", () => {
  const PREFIX = "/pollok-baptist-site/";
  let prefixed;
  // Uses the CLI flag, exactly as the GitHub Pages workflow does; the programmatic
  // constructor ignores a pathPrefix option.
  beforeAll(() => {
    const cli = fileURLToPath(new URL("../node_modules/@11ty/eleventy/cmd.cjs", import.meta.url));
    const json = execFileSync(process.execPath, [cli, `--pathprefix=${PREFIX}`, "--to=json", "--quiet"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    prefixed = new Map(JSON.parse(json).map((r) => [r.url, r.content]));
  }, 60000);

  it("Given_PathPrefix_When_Built_Then_EveryRootRelativeUrlCarriesThePrefix", () => {
    for (const url of EXPECTED_PAGES) {
      const urls = rootRelativeUrls(prefixed.get(url));
      expect(urls.length, `${url} has no root-relative urls to check`).toBeGreaterThan(0);
      for (const u of urls) {
        expect(u.startsWith(PREFIX), `${url} has unprefixed ${u}`).toBe(true);
      }
    }
  });

  it("Given_PathPrefix_When_Built_Then_SiteConfigCarriesBasePathForScripts", () => {
    expect(siteConfigOf(prefixed.get("/")).basePath).toBe(PREFIX);
  });
});

let pages;
beforeAll(async () => {
  const elev = new Eleventy("src", "_site", { configPath: ".eleventy.js", quietMode: true });
  const results = await elev.toJSON();
  pages = new Map(results.map((r) => [r.url, r.content]));
}, 60000);

describe("site build", () => {
  it("Given_TheSource_When_Built_Then_EveryExpectedPageExists", () => {
    for (const url of EXPECTED_PAGES) {
      expect(pages.has(url), `missing ${url}`).toBe(true);
    }
  });

  it("Given_EveryPage_When_Built_Then_NavHasAllLabels", () => {
    for (const url of EXPECTED_PAGES) {
      for (const label of NAV_LABELS) {
        expect(pages.get(url), `${url} lacks nav "${label}"`).toContain(`>${label}<`);
      }
    }
  });

  it("Given_EveryPage_When_Built_Then_NoBuilderPlaceholderText", () => {
    for (const url of EXPECTED_PAGES) {
      for (const p of PLACEHOLDERS) {
        expect(pages.get(url), `${url} contains "${p}"`).not.toContain(p);
      }
    }
  });

  it("Given_GivePage_When_Built_Then_ShowsTheWaysToGiveWithoutTheOldComparisonOrEasyTithe", () => {
    const html = pages.get("/give/");
    const main = html.slice(html.indexOf('id="main"'), html.indexOf('id="footer"'));
    expect(main).not.toContain("<table");
    expect(html.toLowerCase()).not.toContain("easytithe");
    for (const p of ["Zeffy", "Tithe.ly", "Givelify"]) expect(main, p).not.toContain(p);
    expect(main).toMatch(/<h2[^>]*>Give online<\/h2>/);
    expect(main).toContain("Stripe");
    expect(main).toMatch(/<h2[^>]*>Give in person<\/h2>/);
    expect(main).toContain("10:45 AM");
    expect(main).toMatch(/<h2[^>]*>Give by mail<\/h2>/);
    expect(main).toContain("payable to Pollok Baptist Church");
    expect(main).toContain("PO Box 85");
    expect(main).toContain("501(c)(3)");
  });

  it("Given_GivePage_When_Built_Then_GiveOnlineButtonUsesTheStripeLinkOnlyWhenOneIsSet", () => {
    const site = JSON.parse(readFileSync(fileURLToPath(new URL("../src/_data/site.json", import.meta.url)), "utf8"));
    const html = pages.get("/give/");
    const url = site.giving.stripeUrl;
    if (url) {
      expect(url).toMatch(/^https:\/\/(buy|donate)\.stripe\.com\//);
      expect(html).toContain(`href="${url}"`);
      expect(html).toMatch(/>Give online<\/a>/);
    } else {
      expect(html).not.toMatch(/>Give online<\/a>/);
      expect(html).toContain("Online giving link coming soon");
    }
  });

  it("Given_EventsAndAnnouncementsPages_When_Built_Then_HaveMountPointsAndModuleScripts", () => {
    expect(pages.get("/events/")).toContain('id="events-list"');
    expect(pages.get("/events/")).toContain('type="module"');
    expect(pages.get("/announcements/")).toContain('id="announcements-list"');
    expect(pages.get("/announcements/")).toContain('type="module"');
  });

  it("Given_PrayerPage_When_Built_Then_HasMountPointModuleScriptAndHowToAddARequest", () => {
    const html = pages.get("/prayer/");
    const main = html.slice(html.indexOf('id="main"'), html.indexOf('id="footer"'));
    expect(main).toMatch(/<h1[^>]*>.*Prayer Wall/s);
    expect(main).toContain('id="prayer-list"');
    expect(html).toContain('type="module"');
    expect(main).toContain("Tuesday at 11:00 AM");
    expect(main).toContain("prayer request card");
    expect(main).toContain("mailto:office.pollokbaptist@gmail.com");
  });

  it("Given_PublishedSite_When_Built_Then_NoFeedShowsSampleFixtureData", () => {
    const config = siteConfigOf(pages.get("/"));
    for (const feed of ["calendar", "announcements", "prayer"]) {
      expect(config[feed].source, feed).not.toBe("fixture");
    }
  });

  it("Given_SiteConfig_When_Built_Then_CarriesThePrayerFeedSwitch", () => {
    const config = siteConfigOf(pages.get("/prayer/"));
    expect(["off", "fixture", "live"]).toContain(config.prayer.source);
    if (config.prayer.source === "live") expect(config.prayer.docId).toBeTruthy();
  });

  it("Given_HomePage_When_Built_Then_OnlyRotatorIsTheComingUpEvents", () => {
    const html = pages.get("/");
    expect(html).not.toContain('id="notice-bar"');
    expect(html).not.toContain('class="notice"');
    expect(html.indexOf('id="home-events"')).toBeGreaterThan(html.indexOf("Coming Up"));
    // Rotates through every upcoming event, so no cap on the mount.
    expect(html).toContain('id="home-events"');
    expect(html).not.toMatch(/id="home-events"[^>]*data-limit=/);
    expect(html).toMatch(/id="home-events"[^>]*class="[^"]*notice-bar[^"]*event-rotator/);
    expect(html).not.toContain("upcoming-events");
    expect(html).not.toContain('id="home-announcements"');
    expect(html).not.toContain("Latest announcements");
  });

  it("Given_HomeAndContactPages_When_Built_Then_ShowTheSingleSundayServiceTime", () => {
    for (const url of ["/", "/contact/"]) {
      const html = pages.get(url);
      expect(html, url).toContain("10:45 AM");
      expect(html, url).not.toContain("Time to be confirmed");
      expect(html.toLowerCase(), url).not.toContain("evening worship");
    }
  });

  it("Given_WeeklySchedule_When_ContactPageBuilt_Then_ListsSundaySchoolWorshipAndWednesdayInOrder", () => {
    const html = pages.get("/contact/");
    const list = html.slice(html.indexOf('class="service-times"'), html.indexOf('class="map-embed"'));
    const expected = [
      "Sunday School</strong> &middot; 9:45 AM",
      "Sunday Worship</strong> &middot; 10:45 AM",
      "Wednesday Bible Study</strong> &middot; 6:00 PM",
      "Wednesday Kids&#39; Bible Club</strong> &middot; 6:00 PM",
    ];
    const positions = expected.map((e) => list.indexOf(e));
    for (const [i, pos] of positions.entries()) expect(pos, expected[i]).toBeGreaterThan(-1);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("Given_WeeklySchedule_When_EveryPageBuilt_Then_FooterShowsAllFourGatherings", () => {
    for (const url of EXPECTED_PAGES) {
      const html = pages.get(url);
      const footer = html.slice(html.indexOf('id="footer"'), html.indexOf('id="copyright"'));
      for (const t of ["Sunday School", "9:45 AM", "Sunday Worship", "10:45 AM", "Wednesday Bible Study", "6:00 PM", "Bible Club"]) {
        expect(footer, `${url} ${t}`).toContain(t);
      }
    }
  });

  it("Given_WeeklySchedule_When_HomeBuilt_Then_IntroShowsOnlySundayGatherings", () => {
    const html = pages.get("/");
    const intro = html.slice(html.indexOf('id="intro"'), html.indexOf('id="header"'));
    expect(intro).toContain("Sunday School &middot; 9:45 AM");
    expect(intro).toContain("Sunday Worship &middot; 10:45 AM");
    expect(intro).not.toContain("Wednesday");
  });

  it("Given_SundaySchoolListedFirst_When_GivePageBuilt_Then_InPersonGivingStillPointsToWorship", () => {
    const html = pages.get("/give/");
    const main = html.slice(html.indexOf('id="main"'), html.indexOf('id="footer"'));
    expect(main).toContain("during Sunday Worship at 10:45 AM");
    expect(main).not.toContain("during Sunday School");
  });

  it("Given_HomePage_When_Built_Then_IntroCarriesNameServiceTimeAndVisitCall", () => {
    const html = pages.get("/");
    const intro = html.slice(html.indexOf('id="intro"'), html.indexOf('id="header"'));
    expect(intro).toContain("Pollok Baptist");
    expect(intro).toContain("10:45 AM");
    expect(intro).toContain("Plan your visit");
    expect(intro).toContain('href="/contact/"');
  });

  it("Given_HomePage_When_Built_Then_GeneratedMarketingSectionsAreGone", () => {
    const html = pages.get("/");
    expect(html).not.toContain("Join Us This Sunday");
    expect(html).not.toContain(">Services<");
    expect(html).not.toContain(">Our Mission<");
    expect(html).not.toContain(">Grateful Giving<");
    expect(html).not.toContain("mission.jpg");
    expect(html).not.toContain("giving.jpg");
    expect(html).toContain("Coming Up");
  });

  it("Given_EveryPage_When_Built_Then_GiveNavLinkIsStyledAsButton", () => {
    for (const url of EXPECTED_PAGES) {
      expect(pages.get(url), url).toMatch(/<a href="\/give\/"[^>]*class="nav-cta"/);
    }
  });

  it("Given_AnnouncementsPage_When_Built_Then_TextOnlyHeaderWithoutIntroLine", () => {
    const html = pages.get("/announcements/");
    expect(html).not.toContain('class="image main"');
    expect(html).not.toContain("church office");
    expect(html).not.toContain("page-intro");
  });


  it("Given_EveryPage_When_Built_Then_UsesTheMassivelyLayout", () => {
    for (const url of EXPECTED_PAGES) {
      const html = pages.get(url);
      for (const id of ["wrapper", "header", "nav", "main", "footer", "copyright"]) {
        expect(html, `${url} lacks #${id}`).toContain(`id="${id}"`);
      }
      expect(html, url).toContain('href="/assets/css/main.css"');
      expect(html.indexOf('href="/assets/css/main.css"'), url).toBeLessThan(html.indexOf('href="/assets/css/site.css'));
      expect(html, url).toContain('src="/assets/js/massively/main.js"');
    }
  });

  it("Given_EveryPage_When_Built_Then_NavIconsStartWithFacebookBeforePhone", () => {
    for (const url of EXPECTED_PAGES) {
      const html = pages.get(url);
      const icons = html.slice(html.indexOf('<ul class="icons">'), html.indexOf("</nav>"));
      const facebook = icons.indexOf('href="https://www.facebook.com/PollokChurch"');
      expect(facebook, `${url} lacks the Facebook icon`).toBeGreaterThan(-1);
      expect(facebook, url).toBeLessThan(icons.indexOf('href="tel:'));
      expect(icons, url).toMatch(/href="https:\/\/www\.facebook\.com\/PollokChurch"[^>]*class="icon brands fa-facebook-f"/);
      expect(icons, url).toContain('<span class="label">Facebook</span>');
    }
  });

  it("Given_EveryPage_When_Built_Then_FooterCreditsHtml5UpAsTheLicenceRequires", () => {
    for (const url of EXPECTED_PAGES) {
      const html = pages.get(url);
      const copyright = html.slice(html.indexOf('id="copyright"'));
      expect(copyright, url).toContain('Design: <a href="https://html5up.net">HTML5 UP</a>');
    }
  });

  it("Given_EveryPage_When_Built_Then_FooterHasServiceTimeAndChurchContacts", () => {
    for (const url of EXPECTED_PAGES) {
      const html = pages.get(url);
      const footer = html.slice(html.indexOf('id="footer"'), html.indexOf('id="copyright"'));
      expect(footer, url).toContain("10:45 AM");
      expect(footer, url).toContain("(936) 287-1033");
      expect(footer, url).toContain("office.pollokbaptist@gmail.com");
      expect(footer, url).toContain("1053 Paul Townsend Rd");
      expect(footer, url).toContain("PO Box 85");
    }
  });

  it("Given_EveryPage_When_Built_Then_RetiredEmailAddressesNeverAppear", () => {
    // emily@ was replaced by the office Gmail on 2026-10-19; keith@ bounces.
    for (const url of EXPECTED_PAGES) {
      const html = pages.get(url);
      expect(html, url).not.toContain("emily@");
      expect(html, url).not.toContain("keith@");
    }
  });

  it("Given_HomeAndContactPages_When_Built_Then_MapLinksUseTheStreetAddress", () => {
    for (const url of ["/", "/contact/"]) {
      expect(pages.get(url), url).toContain("1053+Paul+Townsend+Rd");
      expect(pages.get(url), url).not.toContain("query=Pollok+Baptist+Church");
    }
    expect(pages.get("/contact/")).toMatch(/<iframe[^>]*src="[^"]*1053\+Paul\+Townsend\+Rd[^"]*"/);
  });

  it("Given_ContactPage_When_Built_Then_ShowsChurchAddressBeforeMailingAddress", () => {
    const html = pages.get("/contact/");
    const cards = html.slice(html.indexOf('class="contact-cards"'), html.indexOf("</ul>", html.indexOf('class="contact-cards"')));
    expect(cards).toContain("<h3>Church address</h3>");
    expect(cards).toContain("1053 Paul Townsend Rd");
    expect(cards).toContain("<h3>Mailing address</h3>");
    expect(cards.indexOf("1053 Paul Townsend Rd")).toBeLessThan(cards.indexOf("PO Box 85"));
  });

  it("Given_AboutPage_When_Built_Then_NamesThePastorAndTheOfficeContacts", () => {
    const html = pages.get("/about/");
    expect(html).toMatch(/<h2[^>]*>Our Pastor<\/h2>/);
    expect(html).toContain("Brad Pixley");
    expect(html).toContain("office.pollokbaptist@gmail.com");
    expect(html).not.toContain("our pastor and staff");
  });

  it("Given_HomePage_When_Built_Then_FeatureTellsABriefHistoryInsteadOfTheScatteredCongregationText", () => {
    const html = pages.get("/");
    const feature = html.slice(html.indexOf('class="post featured"'), html.indexOf("</article>"));
    expect(feature).not.toContain("scattered throughout");
    expect(feature).not.toContain("welcomes visitors with open arms");
    expect(feature).toContain("1891");
    expect(feature).toContain("Warren Chapel");
    expect(feature).toMatch(/href="\/history\/"/);
  });

  it("Given_AboutPage_When_Built_Then_ShowsTheChurchMottoFromTheRoadSign", () => {
    const html = pages.get("/about/");
    expect(html).toContain("To be God's Worshipers, to declare God's glory to the ends of the earth");
    expect(html.indexOf("ends of the earth")).toBeLessThan(html.indexOf("Our Mission</h2>"));
  });

  it("Given_HistoryPage_When_Built_Then_CemeteryMarkerFollowsTheChurchHistoryWithVerbatimTranscript", () => {
    const html = pages.get("/history/");
    expect(html).toMatch(/<h2[^>]*>Pollok Cemetery<\/h2>/);
    const img = html.match(/<img[^>]*history-cemetery-marker\.jpg[^>]*>/);
    expect(img, "cemetery marker photo").not.toBeNull();
    expect(img[0]).toMatch(/alt="[^"]*Pollok Cemetery[^"]*"/);
    const first = "Since the late 1800s, this cemetery has served the residents of the town of Pollok. Before the end " +
      "of the 19th century, the Pollok community was established near a railroad. Here, Richard Blair built the " +
      "settlement's first sawmill, setting Pollok's vital lumber industry in motion. By 1899, Bodan Lumber Company " +
      "established itself in the area. The output of lumber increased, stimulating the area's economy. Louis " +
      "Lipsitz, a local sawmill owner, donated land for the original cemetery plot and over the years, its size has " +
      "increased due to generous land gifts.";
    const second = "Pollok Cemetery became the final resting place for many of the area's original settlers. The " +
      "first burial was in 1899 when a Dr. Warren buried a child, Fannie DeBenon, behind the community meeting " +
      "house. Veteran graves are also present, denoting military service as early as World War I. A Woodmen of the " +
      "World headstone also stands, serving not only as a memorial of the deceased, but also as a symbol of this " +
      "community founded upon sawmills. The Pollok Cemetery Association, organized in 1950, maintains the cemetery.";
    expect(html).toContain(first);
    expect(html).toContain(second);
    expect(html).toContain("Historic Texas Cemetery - 2005");
    expect(html.indexOf("continues to serve the area.")).toBeLessThan(html.indexOf("history-cemetery-marker.jpg"));
    expect(html.indexOf("history-cemetery-marker.jpg")).toBeLessThan(html.indexOf(first));
    expect(html).toContain('href="https://atlas.thc.texas.gov/Details/5507013518"');
    expect(html).toContain("Pollok Cemetery Association");
  });

  it("Given_HomePage_When_Built_Then_MentionsTheTwoHistoricalMarkers", () => {
    const html = pages.get("/");
    const feature = html.slice(html.indexOf('class="post featured"'), html.indexOf("</article>"));
    expect(feature).toMatch(/two Texas Historical Commission markers/i);
    expect(feature).toContain("Pollok Cemetery");
  });

  it("Given_AboutPage_When_Built_Then_HistoryHasMovedToItsOwnPage", () => {
    const html = pages.get("/about/");
    expect(html).not.toMatch(/>Our History<\/h2>/);
    expect(html).not.toContain("Warren Chapel");
    expect(html).not.toContain("our history, other staff");
  });

  it("Given_HistoryPage_When_Built_Then_ShowsTheMarkerPhotoThenAVerbatimTranscript", () => {
    const html = pages.get("/history/");
    expect(html).toMatch(/<h1>History<\/h1>/);
    const img = html.match(/<img[^>]*history-marker\.jpg[^>]*>/);
    expect(img, "marker photo").not.toBeNull();
    expect(img[0]).toMatch(/alt="[^"]*Texas Historical Commission marker[^"]*"/);
    const transcript =
      "Founded as Warren Chapel Baptist Church in 1891, this congregation became known as Pollok " +
      "Baptist Church in 1896. The first meeting place was shared by the Methodist and Presbyterian " +
      "churches. Land acquired in 1906 by the Baptists was the site of the first church building. " +
      "Early baptisms were performed in the Angelina River. Services were held once or twice monthly " +
      "until 1945 when the first full-time pastor was called. Fire destroyed three church buildings " +
      "in 1932, 1955, and 1960; the congregation rebuilt each time, and continues to serve the area.";
    expect(html).toContain(transcript);
    expect(html.indexOf("history-marker.jpg")).toBeLessThan(html.indexOf(transcript));
    expect(html).toContain("(1996)");
  });

  it("Given_EveryPage_When_Built_Then_OurCssAndJsLinksCarryABuildVersion", () => {
    // Pages lets browsers cache files for 10 minutes; a per-build ?v= makes each
    // publish fetch fresh site.css / site.js instead of mixing new HTML with old CSS.
    for (const url of EXPECTED_PAGES) {
      const html = pages.get(url);
      expect(html, url).toMatch(/href="\/assets\/css\/site\.css\?v=[a-z0-9]+"/);
      expect(html, url).toMatch(/src="\/assets\/js\/site\.js\?v=[a-z0-9]+"/);
    }
  });

  it("Given_EveryPage_When_Built_Then_FooterIsOneCompactRow", () => {
    for (const url of EXPECTED_PAGES) {
      const html = pages.get(url);
      const footer = html.slice(html.indexOf('id="footer"'), html.indexOf('id="copyright"'));
      expect(footer.match(/<section/g)?.length, url).toBe(1);
      expect(footer, url).toContain('class="footer-row"');
      expect(footer, url).not.toContain("split contact");
      expect(footer.match(/class="footer-row__item"/g)?.length, url).toBe(5);
    }
  });

  it("Given_HomePage_When_Built_Then_OnlyItHasTheIntro", () => {
    for (const url of EXPECTED_PAGES) {
      expect(pages.get(url).includes('id="intro"'), url).toBe(url === "/");
    }
  });

  it("Given_InnerPages_When_Built_Then_EachOpensWithAPostHeaderH1", () => {
    for (const url of EXPECTED_PAGES.filter((u) => u !== "/")) {
      expect(pages.get(url), url).toMatch(/<header class="major">\s*<h1>[^<]+<\/h1>/);
    }
  });

  it("Given_EveryPage_When_Built_Then_NoFontsCopiedFromTheOldSite", () => {
    for (const url of EXPECTED_PAGES) {
      expect(pages.get(url), url).not.toContain("play-regular.css");
      expect(pages.get(url), url).not.toContain("open-sans.css");
    }
  });

  it("Given_EveryPage_When_Built_Then_NoImagesCarriedOverFromTheOldSiteBuilder", () => {
    // AI images generated by the old site builder, plus a stock photo of unknown licence.
    const OLD = ["worship.jpg", "banner-gathering.jpg", "hero-contact.jpg"];
    for (const url of EXPECTED_PAGES) {
      for (const name of OLD) {
        expect(pages.get(url), `${url} still uses ${name}`).not.toContain(name);
      }
    }
  });

  it("Given_DefaultBuild_When_Built_Then_SiteConfigBasePathIsRoot", () => {
    expect(siteConfigOf(pages.get("/")).basePath).toBe("/");
  });

  it("Given_EveryPage_When_Built_Then_HasTitleAndMetaDescription", () => {
    for (const url of EXPECTED_PAGES) {
      const html = pages.get(url);
      expect(html, url).toMatch(/<title>[^<]+<\/title>/);
      expect(html, url).toMatch(/<meta name="description" content="[^"]+"/);
    }
  });
});

describe("built JavaScript files", () => {
  // A real build to a temp folder: the versioning of module imports happens after
  // Eleventy writes files, so toJSON() cannot see it.
  let out;
  let version;
  beforeAll(() => {
    out = mkdtempSync(join(tmpdir(), "pbc-build-"));
    const cli = fileURLToPath(new URL("../node_modules/@11ty/eleventy/cmd.cjs", import.meta.url));
    execFileSync(process.execPath, [cli, `--output=${out}`, "--quiet"], { encoding: "utf8" });
    version = readFileSync(join(out, "index.html"), "utf8").match(/site\.js\?v=([a-z0-9]+)/)[1];
  }, 60000);

  afterAll(() => {
    rmSync(out, { recursive: true, force: true });
  });

  it("Given_ABuild_When_SiteJsWritten_Then_EveryLocalImportCarriesTheSameVersion", () => {
    const js = readFileSync(join(out, "assets", "js", "site.js"), "utf8");
    const imports = [...js.matchAll(/from "(\.[^"]+)"/g)].map((m) => m[1]);
    expect(imports.length).toBeGreaterThan(0);
    for (const spec of imports) {
      expect(spec.endsWith(`.js?v=${version}`), spec).toBe(true);
    }
  });

  it("Given_ABuild_When_LibModulesWritten_Then_TheirLocalImportsAreVersionedToo", () => {
    const js = readFileSync(join(out, "assets", "js", "lib", "announcements-model.js"), "utf8");
    expect(js).toContain(`from "./format-date.js?v=${version}"`);
  });

  // cPanel (Apache) hosting reads .htaccess from the site root; GitHub Pages ignores it.
  it("Given_ABuild_When_Written_Then_HtaccessRedirectsHttpToHttps", () => {
    const htaccess = readFileSync(join(out, ".htaccess"), "utf8");
    expect(htaccess).toContain("RewriteEngine On");
    expect(htaccess).toMatch(/RewriteCond %\{HTTPS\} !=on/);
    expect(htaccess).toMatch(/RewriteRule .* https:\/\/%\{HTTP_HOST\}%\{REQUEST_URI\} \[L,R=301\]/);
  });

  it("Given_ABuild_When_Written_Then_HtaccessServesOurNotFoundPage", () => {
    const htaccess = readFileSync(join(out, ".htaccess"), "utf8");
    expect(htaccess).toContain("ErrorDocument 404 /404.html");
  });

  it("Given_ABuild_When_SourceFilesChecked_Then_SourceImportsAreLeftUnversioned", () => {
    const src = readFileSync(fileURLToPath(new URL("../src/assets/js/site.js", import.meta.url)), "utf8");
    expect(src).not.toContain("?v=");
  });
});

