import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

const STATUS_JSON = JSON.parse(
  readFileSync(resolve("data/status.json"), "utf8"),
) as {
  source: string;
  asOf: string;
  rows: Array<{ capability: string; status: string; note: string }>;
};

const CHANGES_JSON = JSON.parse(
  readFileSync(resolve("data/changes.json"), "utf8"),
) as {
  simulated: boolean;
  summary: { total: number; changed: number; unchanged: number; unchecked: number };
  entries: Array<{ sourceId: string; schemeIds: string[]; status: string }>;
};

const EXPECTED_HONESTY_STRING =
  "Verdicts come from a rules engine that applies published requirements. Each requirement shows its source and whether a person has re-read it. AI helps explain, plan and chat. It does not decide, and the scholarship provider always makes the final decision.";

const SIMULATED_CHANGED_SCHEMES = [
  "lpdp-share",
  "chevening",
  "fulbright-masters",
  "australia-awards",
  "mext-research",
] as const;

const SIMULATED_UNCHANGED_CONTROLS = ["lpdp-stem", "daad-epos"] as const;

const ENCODED_TIER_AB_SCHEMES = [
  "lpdp-share",
  "lpdp-stem",
  "chevening",
  "fulbright-masters",
  "australia-awards",
  "mext-research",
  "daad-epos",
  "lpdp-australia-awards",
] as const;

const FORBIDDEN_VERDICT_RE = /\b(eligible|qualify|guarantee|guaranteed|chance)\b|%\s*match/i;
const PERSONAL_LEAK_VALUES = ["1996-04-10", "1990-12-31", "3.45", "3.50", "3.55"];

test.describe("Core flow E2E (Steps 2, 3, 4, 5, 5b & /about)", () => {
  test("first-visit hints appear on fresh /hall, dismiss cleanly, and stay dismissed across reload", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/hall");

    const hints = page.getByTestId("first-visit-hints");
    await expect(hints).toBeVisible();
    await expect(hints).toContainText("Welcome to the Harbour Sorting Hall");

    await page.getByTestId("dismiss-hints-btn").click();
    await expect(hints).toBeHidden();

    await page.reload();
    await expect(page.getByTestId("first-visit-hints")).toHaveCount(0);
  });

  test("Stamp Drawer: 15 stamps, live-region filters, listing-only dash, 0 verified, and Step 5b source changes", async ({
    page,
  }) => {
    // Verify committed data/changes.json integrity first (Step 5b honesty rules)
    expect(CHANGES_JSON.simulated).toBe(true);
    expect(CHANGES_JSON.summary.changed).toBe(5);
    expect(CHANGES_JSON.summary.unchanged).toBe(2);
    expect(CHANGES_JSON.summary.unchecked).toBeGreaterThan(0);
    const uncheckedEntries = CHANGES_JSON.entries.filter((e) => e.status === "unchecked");
    expect(uncheckedEntries.length).toBe(CHANGES_JSON.summary.unchecked);
    for (const entry of uncheckedEntries) {
      expect(entry.status).toBe("unchecked");
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/hall?place=drawer");

    // Load Demo D1
    await page.getByTestId("load-demo-d1").click();

    const drawerStamps = page.locator('[data-testid^="drawer-stamp-"]');
    await expect(drawerStamps).toHaveCount(15);

    const liveCount = page.getByTestId("drawer-result-count");
    await expect(liveCount).toHaveAttribute("role", "status");
    await expect(liveCount).toHaveText("15 stamps shown");

    // Level filter updates persistent role="status" live region
    const levelGroup = page.locator("fieldset", { hasText: "Level" });
    await levelGroup.getByRole("button", { name: "Undergraduate", exact: true }).click();
    await expect(liveCount).not.toHaveText("15 stamps shown");
    const ugCount = await drawerStamps.count();
    expect(ugCount).toBeGreaterThan(0);
    expect(ugCount).toBeLessThan(15);
    await levelGroup.getByRole("button", { name: "All", exact: true }).click();
    await expect(liveCount).toHaveText("15 stamps shown");

    // Destination filter
    const destGroup = page.locator("fieldset", { hasText: "Destination" });
    await destGroup.getByRole("button", { name: "Japan", exact: true }).click();
    await expect(liveCount).toHaveText("1 stamp shown");
    await expect(page.getByTestId("drawer-stamp-mext-research")).toBeVisible();
    await destGroup.getByRole("button", { name: "All", exact: true }).click();
    await expect(liveCount).toHaveText("15 stamps shown");

    // Condition filter
    const condGroup = page.locator("fieldset", { hasText: "Condition" });
    await condGroup.getByRole("button", { name: "Open", exact: true }).click();
    const openCount = await drawerStamps.count();
    expect(openCount).toBeGreaterThan(0);
    expect(openCount).toBeLessThan(15);
    await condGroup.getByRole("button", { name: "All", exact: true }).click();
    await expect(liveCount).toHaveText("15 stamps shown");

    // Listing-only stamps show em-dash ("—") and listing-only caption
    const manaaki = page.getByTestId("drawer-stamp-manaaki-nz");
    await expect(manaaki).toContainText("—");
    await expect(manaaki).toContainText("Listing only, no rules encoded");

    // All encoded Tier A/B stamps show "0 verified by a person"
    for (const schemeId of ENCODED_TIER_AB_SCHEMES) {
      await expect(page.getByTestId(`drawer-stamp-${schemeId}`)).toContainText(
        "0 verified by a person",
      );
    }

    // Step 5b: exactly the 5 simulated changed schemes render source-changed-slip
    for (const changedId of SIMULATED_CHANGED_SCHEMES) {
      const slip = page
        .getByTestId(`drawer-stamp-${changedId}`)
        .getByTestId("source-changed-slip");
      await expect(slip).toBeVisible();
      await expect(slip).toContainText("Source changed, re-verify pending");
    }

    // Step 5b: neither unchanged control renders source-changed-slip
    for (const controlId of SIMULATED_UNCHANGED_CONTROLS) {
      await expect(
        page.getByTestId(`drawer-stamp-${controlId}`).getByTestId("source-changed-slip"),
      ).toHaveCount(0);
    }

    // Unchecked schemes are never labelled "unchanged" or falsely marked changed
    const lpdpAa = page.getByTestId("drawer-stamp-lpdp-australia-awards");
    await expect(lpdpAa.getByTestId("source-changed-slip")).toHaveCount(0);
    await expect(lpdpAa).not.toContainText(/\bunchanged\b/i);
  });

  test("end-to-end core flow: Declare, Validation, Verdicts, Explain, Out-of-date, Packing list, Postal route, Album, Privacy, and Delete my data", async ({
    page,
  }) => {
    // Long multi-step journey on 3 engines with 2 workers: the 30 s default is too short (firefox timed out in run 1/2).
    test.setTimeout(120_000);
    const visitedUrls: string[] = [];
    const consoleMessages: string[] = [];

    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) {
        visitedUrls.push(frame.url());
      }
    });
    page.on("console", (msg) => {
      consoleMessages.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });

    // --- Step 3: Declaration slip validation, "I do not know", keyboard & persistence ---
    await page.goto("/hall?station=inspector&scheme=lpdp-share&step=declare");
    await expect(page.getByTestId("declaration-slip")).toBeVisible();

    // Questions come from inputsNeeded (LPDP SHARE has birthDate & GPA, NOT Chevening work periods)
    await expect(page.getByTestId("question-birthDate")).toBeVisible();
    await expect(page.getByTestId("question-degree-gpa")).toBeVisible();
    await expect(page.getByTestId("question-work")).toHaveCount(0);

    // Invalid date + invalid GPA triggers accessible validation summary
    await page.locator("#birthDate-day").fill("31");
    await page.locator("#birthDate-month").fill("02");
    await page.locator("#birthDate-year").fill("1996");
    await page.locator("#degree-gpa-value").fill("4.99");
    await page.getByTestId("send-to-inspector-btn").click();

    const errorSummary = page.getByTestId("slip-error-summary");
    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toHaveAttribute("role", "alert");
    await expect(errorSummary).toContainText("That date does not exist");
    await expect(errorSummary).toContainText("GPA must be between 0 and 4.0");
    expect(page.url()).toContain("step=declare");

    // Keyboard-operable "I do not know" on birthDate + valid custom GPA 3.55 -> persists across reload
    const dobDontKnow = page
      .getByTestId("question-birthDate")
      .getByRole("checkbox", { name: "I do not know" });
    await dobDontKnow.focus();
    await page.keyboard.press("Space");
    await expect(dobDontKnow).toBeChecked();

    await page.locator("#degree-gpa-value").fill("3.55");
    await page.reload();
    await expect(
      page.getByTestId("question-birthDate").getByRole("checkbox", { name: "I do not know" }),
    ).toBeChecked();
    await expect(page.locator("#degree-gpa-value")).toHaveValue("3.55");

    // Submitting with "I do not know" on birthDate produces Unknown on lpdp-age-umum
    await page.getByTestId("send-to-inspector-btn").click();
    await expect(page.getByTestId("verdicts-view")).toBeVisible();
    await expect(page.getByTestId("verdict-row-lpdp-age-umum")).toContainText("Unknown");

    // --- Load Demo D1, verify Declaration slip + Back history preservation ---
    await page.getByTestId("load-demo-d1").click();
    await page.goto("/hall?station=inspector&scheme=lpdp-share&step=declare");
    await expect(page.getByTestId("derived-age-preview")).toContainText("Age on 2026-12-31: 30");
    await expect(page.locator("#birthDate-year")).toHaveValue("1996");
    await expect(page.locator("#degree-gpa-value")).toHaveValue("3.45");

    await page.getByTestId("send-to-inspector-btn").click();
    await expect(page).toHaveURL(/station=inspector/);
    await expect(page).toHaveURL(/scheme=lpdp-share/);
    await expect(page).toHaveURL(/step=verdicts/);
    await expect(page.getByTestId("verdicts-view")).toBeVisible();
    visitedUrls.push(page.url());

    // Browser Back returns to step=declare with answers kept
    await page.goBack();
    await expect(page).toHaveURL(/step=declare/);
    await expect(page.getByTestId("declaration-slip")).toBeVisible();
    await expect(page.locator("#birthDate-year")).toHaveValue("1996");
    await expect(page.locator("#degree-gpa-value")).toHaveValue("3.45");

    // Submit again to inspect Verdicts (Step 2)
    await page.getByTestId("send-to-inspector-btn").click();
    await expect(page.getByTestId("verdicts-view")).toBeVisible();

    // --- Step 2: Verdicts & Explain ---
    const luggageTag = page.getByTestId("luggage-tag");
    await expect(luggageTag).toBeVisible();
    await expect(luggageTag).toContainText("Needs info");
    await expect(luggageTag).toContainText("No rule of this stamp is verified by a person yet.");

    // Real <table> per rack area with <caption> ("n of m met") inside native <details>
    const rackDetails = page.locator('details[data-testid^="rack-area-"]');
    const areaCount = await rackDetails.count();
    expect(areaCount).toBeGreaterThanOrEqual(4);

    for (let i = 0; i < areaCount; i++) {
      const detail = rackDetails.nth(i);
      const caption = detail.locator("table > caption");
      await expect(caption).toHaveCount(1);
      await expect(caption).toContainText(/\d+ of \d+ met/i);

      // Any area with Missing or Unknown must be open by default
      const text = (await detail.textContent()) ?? "";
      if (/\b(Missing|Unknown)\b/.test(text)) {
        const isOpen = await detail.evaluate((el) => (el as HTMLDetailsElement).open);
        expect(isOpen, `Rack area ${i} with Missing/Unknown should be open by default`).toBe(true);
      }
    }

    // Dashed Unverified indicator & short disclaimer footer
    // :visible, because an area with no Missing/Unknown is collapsed by design (asserted above), so its rows are hidden.
    await expect(page.locator(".verdict-row--unverified:visible").first()).toBeVisible();
    await expect(page.getByTestId("verdicts-view")).toContainText("Unverified");
    await expect(page.locator(".verdicts-footer")).toContainText(
      "Decision support only. The provider decides.",
    );

    // Zero D-7 forbidden words in rendered Verdicts body text
    const verdictsText = (await page.getByTestId("verdicts-view").innerText()) ?? "";
    expect(verdictsText).not.toMatch(FORBIDDEN_VERDICT_RE);

    // Why? opens ExplainPanel (&why=<ruleId>); Esc closes it and restores focus
    const whyBtn = page.getByTestId("why-btn-lpdp-test-valid");
    await whyBtn.click();
    await expect(page).toHaveURL(/why=lpdp-test-valid/);
    const explainPanel = page.getByTestId("verdicts-explain-panel");
    await expect(explainPanel).toBeVisible();
    await expect(explainPanel).toContainText("Not yet verified by a person");
    await expect(explainPanel).toContainText("Decision support only. The provider decides.");
    visitedUrls.push(page.url());

    await page.keyboard.press("Escape");
    await expect(explainPanel).toHaveCount(0);
    await expect(page).not.toHaveURL(/why=/);
    await expect(whyBtn).toBeFocused();

    // --- Out-of-date state: switching to Demo D2 marks saved verdict Out of date ---
    await page.getByTestId("load-demo-d2").click();
    await expect(page.getByTestId("verdicts-out-of-date")).toBeVisible();
    await expect(page.getByTestId("verdicts-out-of-date")).toContainText("Out of date");
    await expect(luggageTag).toContainText("Out of date");

    // Re-check updates verdicts cleanly (D2 born 1990-12-31 -> age 36 > 35 -> Missing)
    await page.getByTestId("recheck-btn").click();
    await expect(page.getByTestId("verdicts-out-of-date")).toHaveCount(0);
    await expect(page.getByTestId("verdict-row-lpdp-age-umum")).toContainText("Missing");

    // Switch back to Demo D1 & re-check so Packing list has actionable gaps
    await page.getByTestId("load-demo-d1").click();
    await page.getByTestId("recheck-btn").click();
    await expect(page.getByTestId("verdicts-out-of-date")).toHaveCount(0);

    // --- Step 4: Packing list empty state & gap actions ---
    await page.goto("/hall?station=planner&scheme=chevening");
    await expect(page.getByTestId("packing-empty-no-check")).toBeVisible();
    await expect(page.getByTestId("packing-empty-no-check")).toContainText("No check yet.");

    await page.goto("/hall?station=planner&scheme=lpdp-share");
    await expect(page.getByTestId("packing-list-view")).toBeVisible();
    const packingItems = page.locator('[data-testid^="packing-item-"]');
    const itemCount = await packingItems.count();
    expect(itemCount).toBeGreaterThan(0);

    const firstItem = packingItems.first();
    await expect(firstItem).toContainText("Changes verdict to:");
    await expect(firstItem).toContainText("Lead time not verified");
    await expect(firstItem).not.toContainText(/Lead time:\s*\d+/i);

    // User estimate days input (never from a source)
    const estimateInput = firstItem.locator('input[id^="est-"]');
    await estimateInput.fill("21");
    await expect(firstItem).toContainText("Your estimate, not from a source");

    // Add to route -> Remove from route -> Undo toast restores it
    const routeToggle = firstItem.locator('[data-testid^="route-toggle-"]');
    await routeToggle.click();
    await expect(routeToggle).toHaveText("Remove from route");

    await routeToggle.click();
    await expect(routeToggle).toHaveText("Add to route");
    const toastRegion = page.getByTestId("hall-toast-region");
    await expect(toastRegion).toContainText("Removed");
    await toastRegion.getByRole("button", { name: "Undo" }).click();
    await expect(routeToggle).toHaveText("Remove from route");

    // --- Step 4: Postal route ---
    await page.goto("/hall?station=telegraphist");
    await expect(page.getByTestId("postal-route-view")).toBeVisible();
    await expect(page.locator("ol.route-list").first()).toBeVisible();

    // Closed LPDP SHARE cycle renders dashed "Last cycle (reference)" stop
    await expect(page.getByTestId("postal-route-view")).toContainText("Last cycle (reference)");
    await expect(page.locator(".route-stop--reference").first()).toBeVisible();

    // Action stop controls: Mark done, Move, Delete stop (+ Undo restores)
    const deleteStopBtn = page.locator('[data-testid^="stop-delete-"]').first();
    const stopTestId = await deleteStopBtn.getAttribute("data-testid");
    expect(stopTestId).toBeTruthy();
    const stopId = stopTestId!.replace("stop-delete-", "");

    const doneBtn = page.getByTestId(`stop-done-${stopId}`);
    await doneBtn.click();
    await expect(doneBtn).toHaveAttribute("aria-pressed", "true");
    await expect(doneBtn).toHaveText("Undo done");

    const moveBtn = page.getByTestId(`stop-move-${stopId}`);
    await moveBtn.click();
    await page.locator(`#move-days-${stopId}`).fill("14");
    await page.getByRole("button", { name: "Save date" }).click();

    await deleteStopBtn.click();
    await expect(page.getByTestId(`route-stop-${stopId}`)).toHaveCount(0);
    await expect(toastRegion).toContainText("Stop deleted.");
    await toastRegion.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByTestId(`route-stop-${stopId}`)).toBeVisible();

    // --- Step 5: Stamp Album mount, reload persistence, Remove + Undo ---
    await page.goto("/hall?station=inspector&scheme=lpdp-share&step=verdicts");
    await page.getByTestId("mount-album-btn").click();
    await expect(toastRegion).toContainText("Mounted in album.");

    await page.goto("/hall?place=album");
    const albumEntry = page.getByTestId("album-entry-lpdp-share");
    await expect(albumEntry).toBeVisible();

    await page.reload();
    await expect(page.getByTestId("album-entry-lpdp-share")).toBeVisible();

    await page
      .getByTestId("album-entry-lpdp-share")
      .getByRole("button", { name: "Remove from album" })
      .click();
    await expect(page.getByTestId("album-entry-lpdp-share")).toHaveCount(0);
    await expect(toastRegion).toContainText("Removed from album.");
    await toastRegion.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByTestId("album-entry-lpdp-share")).toBeVisible();

    // --- Privacy & URL contract: unknown routes, unique titles, zero personal leaks ---
    const titleRoutes = [
      "/hall",
      "/hall?view=list",
      "/hall?place=drawer",
      "/hall?place=album",
      "/hall?station=inspector&scheme=lpdp-share&step=declare",
      "/hall?station=inspector&scheme=lpdp-share&step=verdicts",
      "/hall?station=inspector&scheme=lpdp-share&step=verdicts&why=lpdp-age-umum",
      "/hall?station=planner&scheme=lpdp-share",
      "/hall?station=telegraphist",
      "/about",
    ];
    const observedTitles: string[] = [];
    for (const route of titleRoutes) {
      await page.goto(route);
      await expect(page.locator("h1").first()).toBeVisible();
      const title = await page.title();
      expect(title.length, `Non-empty document.title on ${route}`).toBeGreaterThan(0);
      observedTitles.push(title);
      visitedUrls.push(page.url());
    }
    expect(
      new Set(observedTitles).size,
      `Expected unique titles per URL state, got: ${observedTitles.join(" | ")}`,
    ).toBe(titleRoutes.length);

    // Unknown scheme, place, and why render inline notices, never blank pages
    await page.goto("/hall?station=inspector&scheme=nonexistent&step=declare");
    const unknownSchemeNotice = page.getByTestId("unknown-route-notice");
    await expect(unknownSchemeNotice).toBeVisible();
    await expect(unknownSchemeNotice).toContainText("That stamp or rule was not found.");
    await expect(
      unknownSchemeNotice.getByRole("button", { name: "Open the Stamp Drawer" }),
    ).toBeVisible();

    await page.goto("/hall?place=nonexistent");
    const unknownPlaceNotice = page.getByTestId("unknown-route-notice");
    await expect(unknownPlaceNotice).toBeVisible();
    await expect(unknownPlaceNotice).toContainText("That stamp or rule was not found.");
    await expect(
      unknownPlaceNotice.getByRole("button", { name: "Open the Stamp Drawer" }),
    ).toBeVisible();

    await page.goto("/hall?station=inspector&scheme=lpdp-share&step=verdicts&why=nonexistent");
    await expect(page.getByTestId("verdicts-view")).toBeVisible();
    await expect(page.getByTestId("unknown-why-notice")).toBeVisible();
    await expect(page.getByTestId("unknown-why-notice")).toContainText("That rule was not found.");

    // Assert zero personal dossier values ever leaked into URLs or console output
    for (const url of visitedUrls) {
      for (const secret of PERSONAL_LEAK_VALUES) {
        expect(url, `URL must never contain personal value ${secret}`).not.toContain(secret);
      }
    }
    for (const msg of consoleMessages) {
      for (const secret of PERSONAL_LEAK_VALUES) {
        expect(msg, `Console must never log personal value ${secret}`).not.toContain(secret);
      }
    }

    // --- Delete my data clears localStorage personal state & announces confirmation ---
    await page.getByTestId("delete-data-trigger").click();
    const dialog = page.getByTestId("delete-data-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("role", "dialog");
    await expect(dialog).toHaveAttribute("aria-modal", "true");

    await page.getByTestId("delete-data-confirm").click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId("hall-toast-region")).toContainText(
      "Deleted. Your saved data is removed.",
    );

    const remainingPersonalStorage = await page.evaluate(() =>
      window.localStorage.getItem("overseas.v1"),
    );
    expect(remainingPersonalStorage).toBeNull();
  });

  test("/about renders all 33 status rows from data/status.json verbatim and exact §0.8 honesty string", async ({
    page,
  }) => {
    expect(STATUS_JSON.rows).toHaveLength(33);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/about");

    await expect(page.getByTestId("about-honesty-string")).toHaveText(EXPECTED_HONESTY_STRING);
    await expect(page.getByTestId("about-verified-count")).toContainText(
      "0 of 68 rules verified by a person",
    );

    const statusTable = page.getByTestId("about-status-table");
    await expect(statusTable).toBeVisible();
    await expect(statusTable.locator("tbody tr")).toHaveCount(33);

    const tableText = await statusTable.innerText();
    for (const row of STATUS_JSON.rows) {
      expect(tableText, `Missing status row capability: ${row.capability}`).toContain(
        row.capability,
      );
    }
  });
});
