/**
 * The one message catalogue (spec 0.9 UI language). No string literals in components.
 * A value is a string, or a plural object with `one` and `other` forms. Any message that uses {count}
 * must be a plural object (checked by tests/unit/i18n.test.ts).
 */
export type PluralMessage = { one: string; other: string };
export type Message = string | PluralMessage;

export const en = {
  // Existing Step 0 keys (preserved verbatim)
  "site.name": "Overseas",
  "site.description": "A scholarship checker for Indonesian students who want to study abroad.",
  "nav.skipToMain": "Skip to main content",
  "nav.hall": "Hall",
  "nav.about": "About",
  "home.title": "Overseas",
  "home.lede": "Each scholarship is a stamp. Each check result is a postmark.",
  "home.stub": "The landing page is a stub from the step 0 scaffold.",
  "hall.title": "The Hall",
  "hall.stub": "The Hall is a stub from the step 0 scaffold.",
  "about.title": "About Overseas",
  "about.stub": "Status, sources and the AI disclosure will be rendered here from data/status.json.",
  "sprite.smoke.label": "Sprite smoke test: a stamp outline",
  "stamp.smoke.caption": "Stamp generator stub (step 1 owner: ui-designer)",
  "rules.count": { one: "{count} rule", other: "{count} rules" },
  "stamps.verified": { one: "{count} verified by a person", other: "{count} verified by a person" },

  // Landing & navigation actions (spec §0.2 C1-C2)
  "cta.enterHall": "Enter the post office",
  "cta.quickCheck": "Go straight to the quick check",
  "cta.openListView": "Open List view",
  "cta.showHall": "Show me the hall",
  "cta.chooseStamp": "Choose a stamp",
  "cta.doNotShowAgain": "Do not show again",
  "cta.openStampDrawer": "Open the Stamp Drawer",
  "cta.openVerdicts": "Open verdicts",
  "cta.openAlbum": "Open album",
  "cta.openPackingList": "Open packing list",
  "cta.listView": "List view",
  "cta.close": "Close",
  "cta.reload": "Reload",
  "cta.tryAgain": "Try again",
  "cta.undo": "Undo",

  // Docket & banners (spec §0.2 items 1, 5, 6, 7 & desain §9.5, §9.10)
  "docket.checkingStep": "Checking {scheme}, step {step} of 5: {stepName}",
  "docket.step.1": "Choose a stamp",
  "docket.step.2": "Declare",
  "docket.step.3": "Verdicts",
  "docket.step.4": "Plan",
  "docket.step.5": "Mount",
  "docket.pauseAmbient": "Pause ambient life",
  "docket.motionFull": "Motion: Full",
  "docket.motionReduced": "Motion: Reduced",
  "docket.menu": "Menu",
  "banner.demo":
    "Demo. Use made-up data only. Your answers stay on this device. The host sees ordinary web-request data.",
  "banner.offline":
    "You are offline. The hall works with saved data. Changes are kept on this device. Do not reload this page until you are online.",
  "banner.outOfDate": "Out of date",
  "banner.outOfDateLive": "Dossier changed. Send it to the Inspector to update the verdicts.",
  "banner.builtFromCheck": "Built from the check of {date}",
  "banner.builtFromCheckOutOfDate": "Out of date: built from the check of {date}.",
  "banner.sourceChanged": "Source changed, re-verify pending",
  "banner.staleDays": {
    one: "Not re-read for {count} day",
    other: "Not re-read for {count} days",
  },

  // Roster & capability labels (spec §0.8 & desain §9.5)
  "roster.rulesEngine": "Rules engine",
  "roster.aiAssistant": "AI assistant",
  "roster.notOpenYet": "Not open yet, planned for a later version",
  "roster.state.idle": "Idle",
  "roster.state.working": "Working",
  "roster.state.waiting": "Waiting for you",
  "roster.state.shuttered": "Not open yet",

  // Disclaimers (spec §0.2 item 6, §0.8 & desain §9.12)
  "disclaimer.short": "Decision support only. The provider decides.",
  "disclaimer.long":
    "Verdicts come from a rules engine that applies published requirements. Each requirement shows its source and whether a person has re-read it. AI helps explain, plan and chat. It does not decide, and the scholarship provider always makes the final decision.",
  "about.nonAffiliation":
    "Overseas is an independent student project. It is not affiliated with, endorsed by or sponsored by any scholarship provider, government or university named in it. Names are used only to identify the programmes. Rule summaries are in our own words with links to the official page; always confirm on the official site.",
  "about.reportProblem": "To report a problem, send the copied error details to the team contact listed here.",

  // Verdicts & luggage tag (spec §0.5 & desain §9.2)
  "verdict.met": "Met",
  "verdict.partly": "Partly met",
  "verdict.not_met": "Missing",
  "verdict.unknown": "Unknown",
  "verdict.not_applicable": "N/A",
  "verdict.why": "Why?",
  "verdict.verified": "Verified",
  "verdict.unverified": "Unverified",
  "verdict.notYetVerified": "Not yet verified by a person",
  "verdict.wouldBlockOnceVerified": "Would block once verified",
  "verdict.needsFromYou": "Needs from you",
  "verdict.nothingNeededFromYou": "Nothing needed from you.",
  "verdict.sendToInspector": "Send dossier to Inspector",
  "summary.blocked": "Blocked",
  "summary.needs_info": "Needs info",
  "summary.no_blockers_found": "No blockers found against verified rules",
  "summary.noVerifiedRules": "No rule of this stamp is verified by a person yet.",
  "summary.nothingMissing": "Nothing is missing from your answers.",
  "summary.unverifiedNotice": {
    one: "{count} unverified rule shows Missing or Unknown; check it on the official page.",
    other: "{count} unverified rules show Missing or Unknown; check them on the official page.",
  },
  "verdicts.empty": "No check yet. Choose a stamp and send your dossier to the Inspector.",
  "verdicts.loading": {
    one: "Inspector is checking {count} rule.",
    other: "Inspector is checking {count} rules.",
  },
  "verdicts.error":
    "The Inspector could not read the rules for this stamp. The rules file is missing or damaged.",
  "verdicts.copyErrorDetails": "Copy error details",
  "verdicts.chooseAnotherStamp": "Choose another stamp",

  // Cycle banners & stamp conditions (spec §0.2 item 4, §0.3)
  "condition.open": "Open",
  "condition.closed": "Closed",
  "condition.expected": "Expected",
  "condition.unconfirmed": "Unconfirmed",
  "cycle.openUntil": "Open until {date} ({verifiedNote})",
  "cycle.closedBanner": "This cycle closed on {date}. Checked against the last official cycle, {name}.",
  "cycle.expectedBanner": "Opens {date}. Checked against the announced rules.",
  "cycle.unconfirmedBanner": "Next dates are not confirmed. Checked against the last official cycle.",
  "cycle.datesNotVerified": "Dates not yet verified by a person",
  "cycle.datesVerifiedOn": "verified {date}",
  "cycle.deadlinesPerProgramme": "Deadlines set per programme",

  // Explain panel (Inspector's notes, spec §0.2 item 12 & desain §9.3)
  "explain.title": "Inspector's notes",
  "explain.inShort": "In short",
  "explain.verdict": "Verdict",
  "explain.youEntered": "You entered",
  "explain.nothingEntered": "Nothing entered",
  "explain.rule": "Rule",
  "explain.referenceDate": "Reference date",
  "explain.ruleVersion": "Rule version",
  "explain.source": "Source",
  "explain.verifiedOn": "Verified on",
  "explain.verifiedSourceChanged": "Verified on {date}, source changed since",
  "explain.status": "Status",
  "explain.whatWouldChange": "What would change this verdict",
  "explain.dataFooter": "Data {version} ({hash})",

  // Declaration slip & validation copy (spec §0.2 item 2 & desain §9.7)
  "declare.title": "Declaration slip",
  "declare.progress": "Question {current} of {total}",
  "declare.dontKnow": "I do not know",
  "declare.next": "Next",
  "declare.back": "Back",
  "declare.change": "Change",
  "declare.checkAnswers": "Check your answers",
  "declare.checkingRefDate": "Checking against reference date {date}",
  "declare.answeredDontKnow": "You answered I do not know",
  "declare.agePreview": "Age on {date}: {age}",
  "declare.errorSummary": "There is a problem with your answers",
  "declare.err.dateNotReal":
    "That date does not exist. Check the day, month and year, or choose I do not know.",
  "declare.err.dobFuture": "Date of birth is in the future. Check the year.",
  "declare.err.gpaRange":
    "GPA must be between 0 and {max} on the {scale} scale. Change the scale or the number, or choose I do not know.",
  "declare.err.testFuture": "Test date is in the future. Enter the date the test was taken.",
  "declare.err.empty": "Enter an answer or choose I do not know.",
  "declare.err.notNumber": "Use digits only, with a point or a comma for decimals.",

  // Packing list (spec §0.2 C7 & desain §9.7)
  "packing.title": "Packing list",
  "packing.count": { one: "{count} item to tie in", other: "{count} items to tie in" },
  "packing.emptyNoCheck":
    "No check yet. Every item you are missing or still need to find out will appear here after the Inspector has checked a stamp.",
  "packing.emptyNoGaps":
    "Nothing to pack. No requirement of this stamp shows Partly met, Missing or Unknown. Unverified rules are still listed on the verdicts page.",
  "packing.loading": "Planner is listing actions.",
  "packing.error": "Actions could not be built for this stamp. Your verdicts are unchanged.",
  "packing.leadTimeNotVerified": "Lead time not verified",
  "packing.estimateLabel": "My own estimate (days)",
  "packing.estimateNote": "Your estimate, not from a source",
  "packing.findOut": "Find out: {input}",
  "packing.addToRoute": "Add to route",
  "packing.inRoute": "In route",
  "packing.changesTo": "Changes verdict to: {status}",

  // Postal route (spec §0.2 C8 & desain §9.4, §9.7)
  "route.title": "Postal route",
  "route.empty": "Your route has no stops. Add a stamp from the album or an action from the packing list.",
  "route.emptyClosed":
    "No upcoming dates. This cycle closed on {date} and the next dates are not confirmed. Action stops from your packing list still appear here.",
  "route.emptyUnconfirmed":
    "No upcoming dates. The next dates are not confirmed. Action stops from your packing list still appear here.",
  "route.loading": "Telegraphist is drawing the route.",
  "route.error": "The route could not be drawn. Dates are unchanged.",
  "route.showList": "Show list",
  "route.dateNotSet": "Date not set",
  "route.state.done": "Done",
  "route.state.upcoming": "Upcoming",
  "route.state.overdue": "Overdue",
  "route.state.reference": "Reference only",
  "route.markDone": "Mark done",
  "route.deleteStop": "Delete stop",
  "route.stopDeleted": "Stop deleted.",

  // Stamp Drawer & Album (spec §0.2 C3, C9 & desain §9.1, §9.7, §9.8)
  "drawer.title": "Stamp Drawer",
  "drawer.chooseHeading": "Choose a stamp to check",
  "drawer.resultCount": { one: "{count} stamp shown", other: "{count} stamps shown" },
  "drawer.empty": "No stamp matches these filters.",
  "drawer.clearFilters": "Clear filters",
  "drawer.loading": "Opening the Stamp Drawer.",
  "drawer.error": "The stamp list could not be read. The data file is missing or damaged.",
  "stamp.listingOnly": "Listing only, no rules encoded",
  "album.title": "Stamp album",
  "album.mount": "Mount in album",
  "album.mountedToast": "Mounted in album.",
  "album.remove": "Remove from album",
  "album.removedToast": "Removed from album.",
  "album.checkedOn": "Checked {date}",
  "album.empty": "Your album is empty. Pick a stamp in the Stamp Drawer and mount it here.",
  "album.loading": "Opening your album.",
  "album.error":
    "The album could not be opened from this browser. Your saved stamps are not lost; reload the page.",

  // Unknown URL notices & storage/privacy dialogs (spec §0.2 items 8, 12 & desain §9.7, §9.11)
  "notice.unknownStamp": "That stamp was not found: {id}.",
  "notice.unknownPlace": "That place was not found.",
  "notice.unknownRule": "That rule was not found.",
  "storage.unreadable": "Your saved data could not be read.",
  "storage.startFresh": "Start fresh",
  "storage.keepLater": "Keep and try later",
  "privacy.deleteMyData": "Delete my data",
  "privacy.deleteConfirm":
    "Delete saved data on this device? This removes your dossier, album, route and any suggested changes.",
  "privacy.deleteAction": "Delete",
  "privacy.keepAction": "Keep",
  "privacy.deletedToast": "Deleted. Your saved data is removed.",
  "privacy.deleteError":
    "Your saved data could not be removed from this browser. Close other tabs of Overseas and try again.",
  "privacy.savedOn": "Saved on this device on {date}",
  "privacy.sharedComputerNudge": "Using a shared computer? Delete my data when you finish.",
} as const satisfies Record<string, Message>;

export type MessageKey = keyof typeof en;
