import { describe, it, expect } from "vitest";
import { parsePrayerDoc } from "../src/assets/js/lib/prayer-model.js";

describe("parsePrayerDoc", () => {
  it("Given_NameDashRequestLines_When_Parsed_Then_OneEntryPerLineInDocOrder", () => {
    const text = "John Doe - Case of Sniffles\r\n\r\nJane Doe - Toothache\r\n";
    expect(parsePrayerDoc(text)).toEqual([
      { name: "John Doe", request: "Case of Sniffles" },
      { name: "Jane Doe", request: "Toothache" },
    ]);
  });

  it("Given_EnOrEmDashOrSpacedHyphen_When_Parsed_Then_SplitsOnTheFirstSeparator", () => {
    expect(parsePrayerDoc("A – one\nB — two\nC–three")).toEqual([
      { name: "A", request: "one" },
      { name: "B", request: "two" },
      { name: "C", request: "three" },
    ]);
  });

  it("Given_HyphenatedName_When_Parsed_Then_NameKeptWhole", () => {
    expect(parsePrayerDoc("Mary-Kate Smith - surgery")).toEqual([{ name: "Mary-Kate Smith", request: "surgery" }]);
  });

  it("Given_DashInsideTheRequest_When_Parsed_Then_RequestKeepsIt", () => {
    expect(parsePrayerDoc("Jim Doe - recovering - home now")).toEqual([{ name: "Jim Doe", request: "recovering - home now" }]);
  });

  it("Given_NameOnlyLine_When_Parsed_Then_EmptyRequest", () => {
    expect(parsePrayerDoc("Jane Doe")).toEqual([{ name: "Jane Doe", request: "" }]);
  });

  it("Given_ByteOrderMarkAndBlankLines_When_Parsed_Then_Ignored", () => {
    expect(parsePrayerDoc("﻿\n   \nJane Doe - Toothache\n\n")).toEqual([{ name: "Jane Doe", request: "Toothache" }]);
  });

  it("Given_BulletsFromAGoogleDocList_When_Parsed_Then_BulletStripped", () => {
    expect(parsePrayerDoc("* Jane Doe - Toothache\n● John Doe - Sniffles")).toEqual([
      { name: "Jane Doe", request: "Toothache" },
      { name: "John Doe", request: "Sniffles" },
    ]);
  });

  it("Given_EmptyOrMissingText_When_Parsed_Then_EmptyList", () => {
    expect(parsePrayerDoc("")).toEqual([]);
    expect(parsePrayerDoc(undefined)).toEqual([]);
  });
});
