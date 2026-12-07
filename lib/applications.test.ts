/**
 * Saved applications (lib/applications.ts).
 *
 * The module reads globalThis.localStorage lazily, so an in-memory stub
 * exercises the storage half in Node; a stub that refuses writes stands in
 * for a full browser store.
 */
import { afterEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  APPLICATIONS_KEY,
  APPLICATION_LIMITS,
  addApplication,
  cleanApplicationTitle,
  clearApplications,
  createApplication,
  deleteStoredApplication,
  dropUnreadableApplications,
  hasPhoto,
  loadApplications,
  parseApplications,
  removeApplication,
  renameApplication,
  renameStoredApplication,
  saveApplication,
  serializeApplications,
  snapshotCv,
  withCurrentPhoto,
  type SavedApplication,
} from "./applications";
import type { CvData } from "./types/cv";

const PHOTO = "data:image/jpeg;base64,AAAA";

const cv = (over: Partial<CvData["personal"]> = {}, settings: Partial<CvData["settings"]> = {}): CvData => ({
  personal: {
    firstName: "Amina",
    lastName: "Khan",
    headline: "Accountant",
    email: "amina@example.com",
    phone: "+971 50 000 0000",
    location: "Dubai",
    website: "",
    linkedin: "",
    summary: "Accountant with 6 years in UAE trading companies.",
    ...over,
  },
  experience: [
    {
      id: "r1",
      company: "Example Trading LLC",
      role: "Accountant",
      location: "Dubai",
      startDate: "Mar 2021",
      endDate: "",
      isCurrent: true,
      bullets: ["Prepare monthly management accounts."],
    },
  ],
  education: [],
  skills: [{ id: "s1", name: "VAT Returns" }],
  languages: [],
  certifications: [],
  projects: [],
  settings: { templateId: "modern", accentColor: "#0F766E", ...settings },
});

const NOW = new Date("2026-12-06T09:30:00.000Z");

const app = (id: string, over: Partial<Parameters<typeof createApplication>[0]> = {}): SavedApplication =>
  createApplication({ id, now: NOW, title: "Senior Accountant", jobText: "The ad.", changes: 4, cv: cv(), ...over });

/* ─── A storage stub: a map, with an optional rule for refusing writes ───── */
type Stub = { map: Map<string, string>; writes: number; refuse: (value: string) => boolean };

function installStorage(initial: Record<string, string> = {}): Stub {
  const stub: Stub = { map: new Map(Object.entries(initial)), writes: 0, refuse: () => false };
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => stub.map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      stub.writes += 1;
      if (stub.refuse(String(v))) throw new Error("QuotaExceededError");
      stub.map.set(k, String(v));
    },
    removeItem: (k: string) => {
      stub.map.delete(k);
    },
  };
  return stub;
}

afterEach(() => {
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

describe("the record", () => {
  test("holds the title, the ad, the count and the CV without its photo", () => {
    const record = createApplication({
      id: "a1",
      now: NOW,
      title: "  Senior   Accountant ",
      jobText: "Senior Accountant, Dubai.",
      changes: 4,
      cv: cv({ photo: PHOTO, showPhoto: true }),
    });
    assert.equal(record.id, "a1");
    assert.equal(record.createdAt, "2026-12-06T09:30:00.000Z");
    assert.equal(record.title, "Senior Accountant");
    assert.equal(record.jobText, "Senior Accountant, Dubai.");
    assert.equal(record.changes, 4);
    assert.equal(record.cv.personal.firstName, "Amina");
    assert.equal(record.cv.settings.templateId, "modern");
    assert.equal("photo" in record.cv.personal, false);
    assert.equal(JSON.stringify(record).includes(PHOTO), false);
  });

  test("is titled 'Application' when the match found no job title", () => {
    for (const title of [undefined, null, "", "   ", "\n\t"]) {
      assert.equal(app("a", { title }).title, "Application", JSON.stringify(title));
    }
  });

  test("a title is one line of at most 80 characters", () => {
    assert.equal(cleanApplicationTitle("Finance\nManager"), "Finance Manager");
    assert.equal(cleanApplicationTitle("x".repeat(200)).length, APPLICATION_LIMITS.title);
    // counted in characters, so an astral character is never cut in half
    assert.equal(Array.from(cleanApplicationTitle("𠮷".repeat(120))).length, 80);
    assert.equal(cleanApplicationTitle(`${"x".repeat(79)} y`), "x".repeat(79));
  });

  test("the ad is capped at 12,000 characters", () => {
    assert.equal(app("a", { jobText: "j".repeat(20_000) }).jobText.length, 12_000);
    assert.equal(app("a", { jobText: "short" }).jobText, "short");
  });

  test("taking the photo out does not touch the CV it came from", () => {
    const source = cv({ photo: PHOTO });
    const snap = snapshotCv(source);
    assert.equal(source.personal.photo, PHOTO);
    assert.equal(snap.personal.photo, undefined);
    const rest = { ...source.personal };
    delete rest.photo;
    assert.deepEqual(snap.personal, rest);
  });
});

describe("a later download uses the current photo and photo settings", () => {
  test("the photo, whether it is shown and its shape come from the current CV", () => {
    const snapshot = snapshotCv(cv({ showPhoto: false }, { photoShape: "square" }));
    const current = cv({ firstName: "Changed", photo: PHOTO, showPhoto: true }, { templateId: "classic", photoShape: "round" });
    const out = withCurrentPhoto(snapshot, current);
    assert.equal(out.personal.photo, PHOTO);
    assert.equal(out.personal.showPhoto, true);
    assert.equal(out.settings.photoShape, "round");
    // everything else is the snapshot's own
    assert.equal(out.personal.firstName, "Amina");
    assert.equal(out.settings.templateId, "modern");
    assert.equal(out.settings.accentColor, "#0F766E");
    assert.deepEqual(out.experience, snapshot.experience);
  });

  test("with no photo on the current CV, the download has none", () => {
    const out = withCurrentPhoto(snapshotCv(cv({ showPhoto: true }, { photoShape: "square" })), cv());
    assert.equal("photo" in out.personal, false);
    assert.equal("showPhoto" in out.personal, false);
    assert.equal("photoShape" in out.settings, false);
  });

  test("hasPhoto is what decides whether the list mentions it", () => {
    assert.equal(hasPhoto(cv()), false);
    assert.equal(hasPhoto(cv({ photo: "" })), false);
    assert.equal(hasPhoto(cv({ photo: PHOTO })), true);
  });
});

describe("the list", () => {
  test("is newest first and keeps at most 12: the oldest goes when a 13th is saved", () => {
    let list: SavedApplication[] = [];
    for (let i = 1; i <= 12; i += 1) list = addApplication(list, app(`a${i}`));
    assert.equal(list.length, 12);
    assert.equal(list[0].id, "a12");
    assert.equal(list[11].id, "a1");
    list = addApplication(list, app("a13"));
    assert.equal(list.length, 12);
    assert.equal(list[0].id, "a13");
    assert.equal(list.some((a) => a.id === "a1"), false);
    assert.equal(list[11].id, "a2");
  });

  test("rename changes one title and cleans it; an empty name falls back", () => {
    const list = [app("a1"), app("a2")];
    const renamed = renameApplication(list, "a2", "  ADNOC   finance role ");
    assert.equal(renamed[1].title, "ADNOC finance role");
    assert.equal(renamed[0].title, "Senior Accountant");
    assert.equal(renameApplication(list, "a1", "   ")[0].title, "Application");
    assert.deepEqual(renameApplication(list, "nope", "x"), list);
  });

  test("delete removes one record", () => {
    assert.deepEqual(removeApplication([app("a1"), app("a2")], "a1").map((a) => a.id), ["a2"]);
  });
});

describe("the stored payload", () => {
  test("survives a round trip, with the CV schema version stamped on each snapshot", () => {
    const list = [app("a2", { title: "Finance Manager", changes: 0 }), app("a1")];
    const raw = serializeApplications(list);
    assert.deepEqual(JSON.parse(raw).v, 1);
    assert.equal(typeof JSON.parse(raw).items[0].cv.version, "number");
    const back = parseApplications(raw);
    assert.deepEqual(back.map((a) => [a.id, a.title, a.changes, a.jobText, a.createdAt]), [
      ["a2", "Finance Manager", 0, "The ad.", "2026-12-06T09:30:00.000Z"],
      ["a1", "Senior Accountant", 4, "The ad.", "2026-12-06T09:30:00.000Z"],
    ]);
    assert.equal(back[0].cv.personal.summary, list[0].cv.personal.summary);
    assert.deepEqual(back[0].cv.experience, list[0].cv.experience);
    assert.equal(back[0].cv.settings.templateId, "modern");
  });

  test("a photo never reaches storage, even if a record is handed one", () => {
    const withPhoto: SavedApplication = { ...app("a1"), cv: cv({ photo: PHOTO }) };
    assert.equal(serializeApplications([withPhoto]).includes(PHOTO), false);
  });

  test("anything that is not our payload reads as an empty list", () => {
    const good = serializeApplications([app("a1")]);
    for (const raw of [
      null,
      "",
      "not json",
      "null",
      "[]",
      "4",
      JSON.stringify({ items: JSON.parse(good).items }),
      JSON.stringify({ v: 2, items: JSON.parse(good).items }),
      JSON.stringify({ v: 1 }),
      JSON.stringify({ v: 1, items: "none" }),
    ]) {
      assert.deepEqual(parseApplications(raw), [], String(raw));
    }
  });

  test("a record that is not exactly ours is dropped, and the others are kept", () => {
    const good = JSON.parse(serializeApplications([app("ok")])).items[0];
    const broken: unknown[] = [
      null,
      "text",
      { ...good, id: "" },
      { ...good, id: 7 },
      { ...good, id: "b1", createdAt: "yesterday" },
      { ...good, id: "b2", createdAt: 1765013400000 },
      { ...good, id: "b3", title: "" },
      { ...good, id: "b4", title: "x".repeat(81) },
      { ...good, id: "b5", title: " padded " },
      { ...good, id: "b6", jobText: "j".repeat(12_001) },
      { ...good, id: "b7", jobText: null },
      { ...good, id: "b8", changes: -1 },
      { ...good, id: "b9", changes: 1.5 },
      { ...good, id: "b10", changes: "4" },
      { ...good, id: "b11", cv: null },
      { ...good, id: "b12", cv: "a CV" },
      { ...good, id: "b13", cv: { ...good.cv, personal: null } },
      { ...good, id: "b14", cv: { ...good.cv, experience: "none" } },
      { ...good, id: "b15", cv: { ...good.cv, skills: undefined } },
      { ...good, id: "b16", cv: { ...good.cv, settings: {} } },
    ];
    const raw = JSON.stringify({ v: 1, items: [...broken, good] });
    assert.deepEqual(parseApplications(raw).map((a) => a.id), ["ok"]);
  });

  test("never more than 12, and never two records with one id", () => {
    const item = JSON.parse(serializeApplications([app("a")])).items[0];
    const many = Array.from({ length: 20 }, (_, i) => ({ ...item, id: `a${i}` }));
    assert.equal(parseApplications(JSON.stringify({ v: 1, items: many })).length, 12);
    assert.equal(parseApplications(JSON.stringify({ v: 1, items: [item, item, item] })).length, 1);
  });
});

describe("storage", () => {
  test("save, rename and delete write through to the browser's store", () => {
    const stub = installStorage();
    assert.deepEqual(loadApplications(), []);
    assert.equal(saveApplication(app("a1")).saved, true);
    assert.equal(saveApplication(app("a2", { title: "Finance Manager" })).saved, true);
    assert.deepEqual(loadApplications().map((a) => a.id), ["a2", "a1"]);

    assert.equal(renameStoredApplication("a1", "ADNOC role"), true);
    assert.equal(loadApplications()[1].title, "ADNOC role");
    assert.equal(renameStoredApplication("gone", "x"), false);

    assert.equal(deleteStoredApplication("a2"), true);
    assert.deepEqual(loadApplications().map((a) => a.id), ["a1"]);
    assert.equal(deleteStoredApplication("a2"), false);

    // Deleting the last one leaves no empty record behind.
    assert.equal(deleteStoredApplication("a1"), true);
    assert.equal(stub.map.has(APPLICATIONS_KEY), false);
  });

  test("the 13th save drops the oldest", () => {
    installStorage();
    for (let i = 1; i <= 13; i += 1) assert.equal(saveApplication(app(`a${i}`)).saved, true);
    const ids = loadApplications().map((a) => a.id);
    assert.equal(ids.length, 12);
    assert.equal(ids[0], "a13");
    assert.equal(ids.includes("a1"), false);
  });

  test("a full store: the oldest record is dropped and the save is tried once more", () => {
    const stub = installStorage();
    saveApplication(app("old"));
    saveApplication(app("mid"));
    const roomFor = stub.map.get(APPLICATIONS_KEY)!.length + 10; // two records fit, three do not
    stub.refuse = (value) => value.length > roomFor;
    stub.writes = 0;
    const result = saveApplication(app("new"));
    assert.equal(result.saved, true);
    assert.equal(stub.writes, 2, "one refused write, one retry");
    assert.deepEqual(loadApplications().map((a) => a.id), ["new", "mid"]);
    assert.deepEqual(result.list.map((a) => a.id), ["new", "mid"]);
  });

  test("still full after the retry: gives up quietly and leaves the list as it was", () => {
    const stub = installStorage();
    saveApplication(app("old"));
    saveApplication(app("mid"));
    stub.refuse = () => true;
    stub.writes = 0;
    let result: ReturnType<typeof saveApplication> | null = null;
    assert.doesNotThrow(() => {
      result = saveApplication(app("new"));
    });
    assert.equal(result!.saved, false);
    assert.equal(stub.writes, 2, "tried once more, then stopped");
    assert.deepEqual(loadApplications().map((a) => a.id), ["mid", "old"]);
  });

  test("a first save that cannot fit has nothing older to drop", () => {
    const stub = installStorage();
    stub.refuse = () => true;
    const result = saveApplication(app("only"));
    assert.equal(result.saved, false);
    assert.equal(stub.writes, 1);
    assert.deepEqual(result.list, []);
  });

  test("without storage nothing throws and nothing is saved", () => {
    assert.deepEqual(loadApplications(), []);
    assert.equal(saveApplication(app("a1")).saved, false);
    assert.equal(renameStoredApplication("a1", "x"), false);
    assert.equal(deleteStoredApplication("a1"), false);
    assert.doesNotThrow(() => clearApplications());
    assert.equal(dropUnreadableApplications(), false);
  });

  test("a payload that is not ours is removed, not left behind", () => {
    const stub = installStorage({ [APPLICATIONS_KEY]: JSON.stringify({ v: 99, items: [] }) });
    assert.deepEqual(loadApplications(), []);
    assert.equal(stub.map.has(APPLICATIONS_KEY), false);

    stub.map.set(APPLICATIONS_KEY, "not json");
    assert.equal(dropUnreadableApplications(), true);
    assert.equal(stub.map.has(APPLICATIONS_KEY), false);

    // A readable payload is left alone.
    saveApplication(app("a1"));
    assert.equal(dropUnreadableApplications(), false);
    assert.equal(stub.map.has(APPLICATIONS_KEY), true);
  });

  test("clearApplications removes every saved application", () => {
    const stub = installStorage();
    saveApplication(app("a1"));
    saveApplication(app("a2"));
    clearApplications();
    assert.equal(stub.map.has(APPLICATIONS_KEY), false);
    assert.deepEqual(loadApplications(), []);
  });
});

// Saved applications hold CV content and stay on the device. These guards
// keep that true where it could silently stop being true.
describe("source contracts", () => {
  const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");

  test("nothing in the store, the hook or the list makes a network call", () => {
    for (const file of [
      ["lib", "applications.ts"],
      ["hooks", "useSavedApplications.ts"],
      ["components", "jdmatch", "SavedApplications.tsx"],
    ]) {
      assert.doesNotMatch(read(...file), /fetch\(|XMLHttpRequest|sendBeacon|navigator\.share/, file.join("/"));
    }
  });

  test("the list has no download path of its own", () => {
    for (const file of [
      ["components", "jdmatch", "SavedApplications.tsx"],
      ["hooks", "useSavedApplications.ts"],
      ["lib", "applications.ts"],
    ]) {
      assert.doesNotMatch(
        read(...file),
        /downloadCV|exportToDocx|recordCvExport|triggerBlobDownload|\.download\b|createObjectURL|cv_export/,
        file.join("/"),
      );
    }
    // A saved application goes out through the page's one download function.
    const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
    assert.match(panel, /downloadTailored\(kind, "application", application\)/);
    assert.equal((panel.match(/await downloadCV\(/g) ?? []).length, 1);
    assert.equal((panel.match(/await exportToDocx\(/g) ?? []).length, 1);
  });

  test("the list is rendered only behind the application pack flag", () => {
    const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
    assert.match(panel, /const applicationsSection = APPLICATION_PACK_ON && hydrated && \(\s*<SavedApplications/);
    assert.equal((panel.match(/<SavedApplications\b/g) ?? []).length, 1);
    assert.match(panel, /useSavedApplications\(APPLICATION_PACK_ON\)/);
  });

  // The list sits below the whole result block; the pack card links down to
  // it. Both sides use one id, so the link cannot point at nothing.
  test("the pack card links to the list's heading by the list's own id", () => {
    const list = read("components", "jdmatch", "SavedApplications.tsx");
    const card = read("components", "jdmatch", "ApplicationPack.tsx");
    assert.match(list, /export const APPLICATIONS_HEADING_ID = "applications-heading"/);
    assert.match(list, /<h2 id=\{APPLICATIONS_HEADING_ID\}[^>]*tabIndex=\{-1\}/);
    assert.match(card, /href=\{`#\$\{APPLICATIONS_HEADING_ID\}`\}/);
    assert.equal((card.match(/data-pack-applications-link/g) ?? []).length, 1);
    // Only beside the "Saved" line: a pack that was not saved has no list row.
    const saved = card.slice(card.indexOf("data-pack-saved"), card.indexOf("data-pack-save-failed"));
    assert.match(saved, /data-pack-applications-link/);
    // Counted as a click with an id, never with a title.
    assert.match(
      read("components", "jdmatch", "JdMatchPanel.tsx"),
      /track\("cta_click", \{ cta_id: "pack_applications", cta_location: "pack_card" \}\)/,
    );
  });

  test("the three events carry an enum at most, never a title or any text", () => {
    const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
    const calls = panel.match(/track\("application_[a-z_]+"[^)]*\)/g) ?? [];
    assert.deepEqual(
      calls.map((c) => c.replace(/\s+/g, " ")).sort(),
      [
        'track("application_deleted")',
        'track("application_download", { format: kind })',
        'track("application_saved")',
      ],
    );
    assert.match(read("lib", "analytics.ts"), /"format"/);
  });

  test("Start a new CV clears the list, and its dialog says so", () => {
    const store = read("lib", "store", "cvStore.ts");
    const resetBody = store.slice(store.indexOf("  reset: () => {"));
    assert.match(resetBody.slice(0, resetBody.indexOf("importJson:")), /clearApplications\(\)/);
    assert.match(read("components", "builder", "StartOverDialog.tsx"), /saved application/i);
  });
});
