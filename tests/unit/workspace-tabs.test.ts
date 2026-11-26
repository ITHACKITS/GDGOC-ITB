import { describe, expect, it } from "vitest";
import {
  clockTimeLabel,
  docChoiceFromDossier,
  dossierValueFromDocChoice,
  formatDayMonth,
  isUserActionMilestone,
  mergeDocumentKit,
  scopeLiveOutputs,
  splitTitleTime,
  splitTodoItems,
  stageAnchorDate,
  testEntryFromAnswer,
  timelineActiveStep,
  timelineProgress,
  todoProgress,
  userFacingNotes,
  workEntryFromYears,
} from "@/frontend/lib/workspace-tabs";

describe("document status mapping", () => {
  it("maps dossier values to the three choices plus unset", () => {
    expect(docChoiceFromDossier(true)).toBe("ready");
    expect(docChoiceFromDossier(false)).toBe("not_yet");
    expect(docChoiceFromDossier(null)).toBe("unsure");
    expect(docChoiceFromDossier(undefined)).toBe("unset");
  });

  it("maps a choice back to the dossier value the engine reads", () => {
    expect(dossierValueFromDocChoice("ready")).toBe(true);
    expect(dossierValueFromDocChoice("not_yet")).toBe(false);
    expect(dossierValueFromDocChoice("unsure")).toBeNull();
  });
});

describe("mergeDocumentKit", () => {
  it("keeps rule items and drops essentials they already cover", () => {
    const merged = mergeDocumentKit(
      [{ key: "transcripts" }, { key: "health_certificate" }],
      [{ key: "academic_transcripts" }, { key: "passport_id" }],
    );
    expect(merged.map((d) => d.key)).toEqual(["transcripts", "health_certificate", "passport_id"]);
  });

  it("treats diploma and essay rule items as covering transcripts and study plan", () => {
    const merged = mergeDocumentKit(
      [{ key: "diploma_or_skl" }, { key: "commitment_essay" }, { key: "unconditional_uk_offer" }],
      [{ key: "academic_transcripts" }, { key: "study_research_plan" }, { key: "unconditional_loa" }],
    );
    expect(merged.map((d) => d.key)).toEqual(["diploma_or_skl", "commitment_essay", "unconditional_uk_offer"]);
  });

  it("returns every essential when the scheme has no document rule", () => {
    const merged = mergeDocumentKit([], [{ key: "academic_transcripts" }, { key: "passport_id" }]);
    expect(merged.map((d) => d.key)).toEqual(["academic_transcripts", "passport_id"]);
  });
});

describe("splitTodoItems", () => {
  it("removes find-out items and counts them as open questions", () => {
    const result = splitTodoItems([
      { kind: "find_out" as const },
      { kind: "gap_action" as const },
      { kind: "find_out" as const },
      { kind: "verify_official" as const },
    ]);
    expect(result.actions).toHaveLength(2);
    expect(result.actions.every((a) => a.kind !== "find_out")).toBe(true);
    expect(result.openQuestionCount).toBe(2);
  });
});

describe("stageAnchorDate", () => {
  it("uses the start, then the end, then the results date", () => {
    expect(stageAnchorDate({ start: "2026-04-01", end: "2026-04-22" })).toBe("2026-04-01");
    expect(stageAnchorDate({ end: "2026-05-01" })).toBe("2026-05-01");
    expect(stageAnchorDate({ resultsOn: "2026-06-08" })).toBe("2026-06-08");
    expect(stageAnchorDate({})).toBeNull();
  });
});

describe("isUserActionMilestone", () => {
  it("only prep milestones are things the applicant does", () => {
    expect(isUserActionMilestone("prep_milestone")).toBe(true);
    expect(isUserActionMilestone("reference_cycle")).toBe(false);
    expect(isUserActionMilestone("confirmed")).toBe(false);
  });
});

describe("userFacingNotes", () => {
  it("drops internal research notes and keeps advice", () => {
    expect(
      userFacingNotes([
        "FY2028 Indonesia call is not announced as of 2026-11-20 (April registration pattern is an inference only).",
        "[VERIFY] Interview format may change.",
        "  Field of study must match your previous degree.  ",
      ]),
    ).toEqual(["Field of study must match your previous degree."]);
  });
});

describe("workEntryFromYears", () => {
  it("stores exactly the years entered, ending today", () => {
    expect(workEntryFromYears(1.5, "2026-08-28")).toEqual({ start: "2025-02-28", end: "2026-08-28" });
    expect(workEntryFromYears(2, "2026-08-28")).toEqual({ start: "2024-08-28", end: "2026-08-28" });
  });

  it("records zero years as zero, never a default", () => {
    expect(workEntryFromYears(0, "2026-08-28")).toEqual({ start: "2026-08-28", end: "2026-08-28" });
  });

  it("rejects negative or non-numeric input", () => {
    expect(workEntryFromYears(-1, "2026-08-28")).toBeNull();
    expect(workEntryFromYears(Number.NaN, "2026-08-28")).toBeNull();
  });
});

describe("testEntryFromAnswer", () => {
  it("parses a typed IELTS answer without inventing a lowest band", () => {
    expect(testEntryFromAnswer("IELTS|7.5|2025-03-10")).toEqual({
      test: "IELTS",
      score: "7.5",
      scale: "0-9",
      takenOn: "2025-03-10",
    });
  });

  it("parses TOEFL iBT on its own scale", () => {
    expect(testEntryFromAnswer("TOEFL_IBT|100|2025-01-01")).toEqual({
      test: "TOEFL_IBT",
      score: "100",
      scale: "0-120",
      takenOn: "2025-01-01",
    });
  });

  it("rejects scores outside the test's scale or step", () => {
    expect(testEntryFromAnswer("IELTS|12|2025-03-10")).toBeNull();
    expect(testEntryFromAnswer("IELTS|7.3|2025-03-10")).toBeNull();
    expect(testEntryFromAnswer("TOEFL_IBT|150|2025-03-10")).toBeNull();
    expect(testEntryFromAnswer("TOEFL_IBT|99.5|2025-03-10")).toBeNull();
  });

  it("rejects a missing date or unknown test", () => {
    expect(testEntryFromAnswer("IELTS|7.5|")).toBeNull();
    expect(testEntryFromAnswer("CAMBRIDGE|180|2025-03-10")).toBeNull();
  });
});

describe("scopeLiveOutputs", () => {
  it("keeps AI outputs only for the scholarship they were written for", () => {
    const outputs = { planner: "for LPDP" };
    expect(scopeLiveOutputs(outputs, "lpdp-share", "lpdp-share")).toBe(outputs);
    expect(scopeLiveOutputs(outputs, "lpdp-share", "lpdp-stem")).toBeNull();
    expect(scopeLiveOutputs(outputs, undefined, "lpdp-stem")).toBe(outputs);
    expect(scopeLiveOutputs(null, "lpdp-share", "lpdp-share")).toBeNull();
  });
});

describe("timelineActiveStep", () => {
  const today = "2026-08-28";

  it("counts the leading stages that have ended before today", () => {
    expect(
      timelineActiveStep(
        [{ endDate: "2026-07-31" }, { endDate: "2026-08-27" }, { endDate: "2026-09-01" }],
        today,
      ),
    ).toBe(2);
  });

  it("treats a stage ending today as still open", () => {
    expect(timelineActiveStep([{ endDate: "2026-08-28" }], today)).toBe(0);
  });

  it("counts undated steps the student ticked, and stops at the first open one", () => {
    expect(
      timelineActiveStep([{ done: true }, { endDate: "2026-01-01" }, {}, { endDate: "2026-01-02" }], today),
    ).toBe(2);
  });

  it("is zero for an empty timeline", () => {
    expect(timelineActiveStep([], today)).toBe(0);
  });
});

describe("timelineProgress", () => {
  it("is the share of the axis between the first and the last completed dot", () => {
    expect(timelineProgress(0, 5)).toBe(0);
    expect(timelineProgress(1, 5)).toBe(0);
    expect(timelineProgress(2, 5)).toBe(0.25);
    expect(timelineProgress(5, 5)).toBe(1);
  });

  it("stays within 0 and 1 for odd inputs", () => {
    expect(timelineProgress(9, 2)).toBe(1);
    expect(timelineProgress(1, 1)).toBe(0);
    expect(timelineProgress(3, 0)).toBe(0);
  });
});

describe("formatDayMonth", () => {
  it("writes an ISO date as day and short month", () => {
    expect(formatDayMonth("2026-06-30", "en")).toBe("30 Jun");
    expect(formatDayMonth("2026-08-03", "id")).toBe("3 Agu");
  });

  it("returns the input unchanged when it is not an ISO date", () => {
    expect(formatDayMonth("soon", "en")).toBe("soon");
  });
});

describe("todoProgress", () => {
  const tasks = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("counts done tasks and points at the first open one", () => {
    expect(todoProgress(tasks, ["a"])).toEqual({ done: 1, total: 3, remaining: 2, nextId: "b" });
  });

  it("skips done tasks anywhere in the list when finding the next one", () => {
    expect(todoProgress(tasks, ["a", "b"]).nextId).toBe("c");
    expect(todoProgress(tasks, ["b"]).nextId).toBe("a");
  });

  it("has no next task when everything is done or the list is empty", () => {
    expect(todoProgress(tasks, ["a", "b", "c"])).toEqual({ done: 3, total: 3, remaining: 0, nextId: null });
    expect(todoProgress([], [])).toEqual({ done: 0, total: 0, remaining: 0, nextId: null });
  });

  it("ignores done ids that are not in the list", () => {
    expect(todoProgress(tasks, ["zzz"]).done).toBe(0);
  });
});

describe("testEntryFromAnswer: more tests from the merged main branch", () => {
  it("accepts TOEFL ITP, PTE Academic, Duolingo and JLPT on their own scales", () => {
    expect(testEntryFromAnswer("TOEFL_ITP|550|2025-01-01")).toEqual({
      test: "TOEFL_ITP",
      score: "550",
      scale: "310-677",
      takenOn: "2025-01-01",
    });
    expect(testEntryFromAnswer("PTE_ACADEMIC|65|2025-01-01")?.scale).toBe("10-90");
    expect(testEntryFromAnswer("DUOLINGO|120|2025-01-01")?.scale).toBe("10-160");
    expect(testEntryFromAnswer("JLPT|N2|2025-01-01")).toEqual({
      test: "JLPT",
      score: "N2",
      scale: "N5-N1",
      takenOn: "2025-01-01",
    });
  });

  it("rejects scores outside those scales", () => {
    expect(testEntryFromAnswer("TOEFL_ITP|700|2025-01-01")).toBeNull();
    expect(testEntryFromAnswer("PTE_ACADEMIC|95|2025-01-01")).toBeNull();
    expect(testEntryFromAnswer("DUOLINGO|165|2025-01-01")).toBeNull();
    expect(testEntryFromAnswer("JLPT|N6|2025-01-01")).toBeNull();
  });
});

describe("deadline times", () => {
  it("reads the local clock time of a cycle close and names the Indonesian zone", () => {
    expect(clockTimeLabel("2026-07-31T23:59:00+07:00", "Asia/Jakarta")).toBe("23:59 WIB");
    expect(clockTimeLabel("2026-10-06T12:00:00Z", "UTC")).toBe("12:00 UTC");
  });

  it("has no time for midnight starts or date-only values", () => {
    expect(clockTimeLabel("2026-06-30T00:00:00+07:00", "Asia/Jakarta")).toBeNull();
    expect(clockTimeLabel("2026-06-30", "Asia/Jakarta")).toBeNull();
  });

  it("splits a time written in a stage title out of the title", () => {
    expect(splitTitleTime("Online registration and document arrival (23:59 WIB)")).toEqual({
      title: "Online registration and document arrival",
      time: "23:59 WIB",
    });
    expect(splitTitleTime("Unconditional UK university offer deadline (17:00 BST)")).toEqual({
      title: "Unconditional UK university offer deadline",
      time: "17:00 BST",
    });
    expect(splitTitleTime("Written exam results")).toEqual({ title: "Written exam results", time: null });
  });
});
