// The three ways to start a CV, as the first screen offers them (guided
// start, 2026-12-21). The words live here so a test can hold them to the
// rules:
//
// - each card says what the person GETS and roughly how long it takes;
// - Import is drawn first and stronger, and that is the only nudge: no card
//   is hidden, greyed, pre-selected or worded as the lesser choice, and
//   nothing on the screen stops anyone from typing straight into the form;
// - the times are rough and say so ("about"). They are our own estimates,
//   not measurements: replace them when there is a measured median;
// - the one card that sends text to the AI says so on the card.

export type StartPathId = "import" | "describe" | "hand";

export type StartPath = {
  id: StartPathId;
  title: string;
  /** What you have at the end of it. */
  outcome: string;
  /** Rough time, always opening with "About". */
  time: string;
  /** A fact the person should know before choosing. */
  note: string;
  primary?: boolean;
};

export const START_PATHS: readonly StartPath[] = [
  {
    id: "import",
    title: "Import my CV",
    outcome: "Pick a PDF or Word file. Its details are filled in for you to check and improve.",
    time: "About 2 minutes",
    note: "Read in this browser. The file is never uploaded.",
    primary: true,
  },
  {
    id: "describe",
    title: "Describe yourself",
    outcome: "Type a few sentences about your work. You get a draft CV to check and edit.",
    time: "About 5 minutes",
    note: "Uses AI: what you type is sent to our AI provider.",
  },
  {
    id: "hand",
    title: "Fill by hand",
    outcome: "Answer one short screen at a time, starting with your name below.",
    time: "About 15 minutes",
    note: "Saved in this browser as you type.",
  },
];

/** The cards for this build: "Describe yourself" only where it is switched on. */
export const startPaths = (describeOn: boolean): StartPath[] =>
  START_PATHS.filter((p) => p.id !== "describe" || describeOn);
