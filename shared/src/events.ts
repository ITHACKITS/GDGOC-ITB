import { z } from "zod";

export const AGENT_IDS = [
  "postmaster",
  "inspector",
  "planner",
  "telegraphist",
  "cartographer",
  "examiner",
  "community",
] as const;

export const TAB_AGENT_IDS = [
  "inspector",
  "planner",
  "telegraphist",
  "cartographer",
  "examiner",
  "community",
] as const;

export const AgentIdSchema = z.enum(AGENT_IDS);
export const TabAgentIdSchema = z.enum(TAB_AGENT_IDS);

export type AgentId = z.infer<typeof AgentIdSchema>;
export type TabAgentId = z.infer<typeof TabAgentIdSchema>;

export type AgentCapabilityLabel = "Rules engine" | "AI assistant" | "Not open yet";
export type AgentPaletteColor = "vermilion" | "harbour" | "teal" | "gold";

export interface AgentRosterEntry {
  readonly id: AgentId;
  readonly displayName: string;
  readonly role: string;
  readonly tabLabel: string | null;
  readonly capabilityLabel: AgentCapabilityLabel;
  readonly color: AgentPaletteColor;
}

export const AGENT_ROSTER: readonly AgentRosterEntry[] = [
  {
    id: "postmaster",
    displayName: "Postmaster",
    role: "Leader",
    tabLabel: null,
    capabilityLabel: "AI assistant",
    color: "vermilion",
  },
  {
    id: "inspector",
    displayName: "Inspector",
    role: "Rules check",
    tabLabel: "Check",
    capabilityLabel: "Rules engine",
    color: "harbour",
  },
  {
    id: "planner",
    displayName: "Planner",
    role: "Next steps",
    tabLabel: "To do",
    capabilityLabel: "Rules engine",
    color: "teal",
  },
  {
    id: "telegraphist",
    displayName: "Telegraphist",
    role: "Dates",
    tabLabel: "Timeline",
    capabilityLabel: "Rules engine",
    color: "gold",
  },
  {
    id: "cartographer",
    displayName: "Cartographer",
    role: "Costs",
    tabLabel: "Costs",
    capabilityLabel: "Rules engine",
    color: "harbour",
  },
  {
    id: "examiner",
    displayName: "Examiner",
    role: "Documents",
    tabLabel: "Documents",
    capabilityLabel: "AI assistant",
    color: "vermilion",
  },
  {
    id: "community",
    displayName: "Consul",
    role: "People",
    tabLabel: "Community",
    capabilityLabel: "Rules engine",
    color: "teal",
  },
] as const;

export const AGENT_ROSTER_BY_ID: Readonly<Record<AgentId, AgentRosterEntry>> = {
  postmaster: AGENT_ROSTER[0],
  inspector: AGENT_ROSTER[1],
  planner: AGENT_ROSTER[2],
  telegraphist: AGENT_ROSTER[3],
  cartographer: AGENT_ROSTER[4],
  examiner: AGENT_ROSTER[5],
  community: AGENT_ROSTER[6],
};

export function clipEventText(text: string, maxChars = 200): string {
  const trimmed = text.trim();
  return trimmed.length > maxChars ? trimmed.slice(0, maxChars) : trimmed;
}

export function clipBubbleWords(text: string, maxWords = 5): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(" ");
  return words.slice(0, maxWords).join(" ");
}

const ClippedTextSchema = z
  .string()
  .min(1)
  .transform((val) => clipEventText(val, 200));

export const OfficeTaskEventSchema = z.strictObject({
  type: z.literal("task"),
  text: ClippedTextSchema,
  mode: z.enum(["live", "simulated"]),
});

export const OfficeSpawnEventSchema = z.strictObject({
  type: z.literal("spawn"),
  agent: AgentIdSchema,
  label: ClippedTextSchema,
  parent: z.literal("postmaster"),
});

export const OfficeToolEventSchema = z.strictObject({
  type: z.literal("tool"),
  agent: AgentIdSchema,
  tool: ClippedTextSchema,
});

export const OfficeThinkEventSchema = z.strictObject({
  type: z.literal("think"),
  agent: AgentIdSchema,
});

export const OfficeMessageEventSchema = z.strictObject({
  type: z.literal("message"),
  from: AgentIdSchema,
  to: AgentIdSchema,
  text: ClippedTextSchema,
});

export const OfficeDoneEventSchema = z.strictObject({
  type: z.literal("done"),
  agent: AgentIdSchema,
  ms: z.number().nonnegative(),
  result: z.unknown(),
});

export const OfficeErrorEventSchema = z.strictObject({
  type: z.literal("error"),
  agent: AgentIdSchema,
  reason: ClippedTextSchema,
});

export const OfficeEventSchema = z.discriminatedUnion("type", [
  OfficeTaskEventSchema,
  OfficeSpawnEventSchema,
  OfficeToolEventSchema,
  OfficeThinkEventSchema,
  OfficeMessageEventSchema,
  OfficeDoneEventSchema,
  OfficeErrorEventSchema,
]);

export type OfficeTaskEvent = z.infer<typeof OfficeTaskEventSchema>;
export type OfficeSpawnEvent = z.infer<typeof OfficeSpawnEventSchema>;
export type OfficeToolEvent = z.infer<typeof OfficeToolEventSchema>;
export type OfficeThinkEvent = z.infer<typeof OfficeThinkEventSchema>;
export type OfficeMessageEvent = z.infer<typeof OfficeMessageEventSchema>;
export type OfficeDoneEvent = z.infer<typeof OfficeDoneEventSchema>;
export type OfficeErrorEvent = z.infer<typeof OfficeErrorEventSchema>;
export type OfficeEvent = z.infer<typeof OfficeEventSchema>;

export type AgentStatus = "waiting" | "working" | "thinking" | "done" | "error";
export type AgentStatusWord = "Waiting" | "Working" | "Thinking" | "Done" | "Error";

export const STATUS_WORDS: Readonly<Record<AgentStatus, AgentStatusWord>> = {
  waiting: "Waiting",
  working: "Working",
  thinking: "Thinking",
  done: "Done",
  error: "Error",
};

export interface AgentDeskState {
  readonly id: AgentId;
  readonly status: AgentStatus;
  readonly statusWord: AgentStatusWord;
  readonly bubble: string | null;
  readonly activeTool: string | null;
  readonly durationMs: number | null;
  readonly errorReason: string | null;
  readonly spawned: boolean;
}

export interface ReportPostcard {
  readonly id: string;
  readonly from: AgentId;
  readonly to: "postmaster";
  readonly text: string;
}

export interface OfficeRunState {
  readonly mode: "live" | "simulated";
  readonly taskText: string | null;
  readonly meetingActive: boolean;
  readonly hasFirstDone: boolean;
  readonly allDone: boolean;
  readonly agents: Readonly<Record<AgentId, AgentDeskState>>;
  readonly reportQueue: readonly ReportPostcard[];
  readonly outputs: Readonly<Partial<Record<AgentId, unknown>>>;
  readonly events: readonly OfficeEvent[];
  readonly unknownEventCount: number;
}

export function createInitialOfficeState(
  mode: "live" | "simulated" = "simulated",
): OfficeRunState {
  const agents = {} as Record<AgentId, AgentDeskState>;
  for (const id of AGENT_IDS) {
    agents[id] = {
      id,
      status: "waiting",
      statusWord: "Waiting",
      bubble: null,
      activeTool: null,
      durationMs: null,
      errorReason: null,
      spawned: id === "postmaster",
    };
  }
  return {
    mode,
    taskText: null,
    meetingActive: false,
    hasFirstDone: false,
    allDone: false,
    agents,
    reportQueue: [],
    outputs: {},
    events: [],
    unknownEventCount: 0,
  };
}

function updateAgent(
  agents: Readonly<Record<AgentId, AgentDeskState>>,
  id: AgentId,
  patch: Partial<Omit<AgentDeskState, "id" | "statusWord">> & { status?: AgentStatus },
): Record<AgentId, AgentDeskState> {
  const prev = agents[id];
  const nextStatus = patch.status ?? prev.status;
  return {
    ...agents,
    [id]: {
      ...prev,
      ...patch,
      status: nextStatus,
      statusWord: STATUS_WORDS[nextStatus],
    },
  };
}

function computeAllDone(agents: Readonly<Record<AgentId, AgentDeskState>>): boolean {
  return TAB_AGENT_IDS.every(
    (id) => agents[id].status === "done" || agents[id].status === "error",
  );
}

/**
 * Pure deterministic reducer for the closed Agent Office event set (`my critic.md` §f3).
 * - Validates and clips every incoming event via Zod (`OfficeEventSchema`).
 * - Unknown or malformed events are ignored and counted in `unknownEventCount` (never throws).
 * - Speech bubbles are strictly capped to max 5 words.
 */
export function reduceOfficeEvent(
  state: OfficeRunState,
  rawEvent: unknown,
): OfficeRunState {
  const parsed = OfficeEventSchema.safeParse(rawEvent);
  if (!parsed.success) {
    return {
      ...state,
      unknownEventCount: state.unknownEventCount + 1,
    };
  }

  const event = parsed.data;
  const nextEvents = [...state.events, event];

  switch (event.type) {
    case "task": {
      const agents = updateAgent(state.agents, "postmaster", {
        status: "working",
        bubble: "Team, new plan.",
        spawned: true,
      });
      return {
        ...state,
        mode: event.mode,
        taskText: event.text,
        meetingActive: true,
        agents,
        events: nextEvents,
      };
    }

    case "spawn": {
      const agents = updateAgent(state.agents, event.agent, {
        status: "working",
        bubble: "On it.",
        spawned: true,
        errorReason: null,
      });
      return {
        ...state,
        agents,
        events: nextEvents,
      };
    }

    case "tool": {
      const agents = updateAgent(state.agents, event.agent, {
        status: "working",
        activeTool: event.tool,
      });
      return {
        ...state,
        agents,
        events: nextEvents,
      };
    }

    case "think": {
      const agents = updateAgent(state.agents, event.agent, {
        status: "thinking",
        activeTool: null,
      });
      return {
        ...state,
        agents,
        events: nextEvents,
      };
    }

    case "message": {
      const bubbleText = clipBubbleWords(event.text, 5);
      const agents = updateAgent(state.agents, event.from, {
        bubble: bubbleText,
      });
      const reportQueue =
        event.to === "postmaster" && event.from !== "postmaster"
          ? [
              ...state.reportQueue,
              {
                id: `report-${event.from}-${state.reportQueue.length + 1}`,
                from: event.from,
                to: "postmaster" as const,
                text: event.text,
              },
            ]
          : state.reportQueue;
      return {
        ...state,
        agents,
        reportQueue,
        events: nextEvents,
      };
    }

    case "done": {
      let agents = updateAgent(state.agents, event.agent, {
        status: "done",
        bubble: "Done. Sending.",
        activeTool: null,
        durationMs: event.ms,
      });
      const outputs = {
        ...state.outputs,
        [event.agent]: event.result,
      };
      const allDone = computeAllDone(agents);
      if (allDone && agents.postmaster.status !== "done") {
        agents = updateAgent(agents, "postmaster", {
          status: "done",
          bubble: "All checks ready.",
          activeTool: null,
        });
      }
      const alreadyQueued = state.reportQueue.some((r) => r.from === event.agent);
      const reportQueue =
        event.agent !== "postmaster" && !alreadyQueued
          ? [
              ...state.reportQueue,
              {
                id: `report-${event.agent}-${state.reportQueue.length + 1}`,
                from: event.agent,
                to: "postmaster" as const,
                text: "Done. Sending.",
              },
            ]
          : state.reportQueue;
      return {
        ...state,
        hasFirstDone: true,
        allDone,
        agents,
        reportQueue,
        outputs,
        events: nextEvents,
      };
    }

    case "error": {
      const agents = updateAgent(state.agents, event.agent, {
        status: "error",
        bubble: "Need retry.",
        activeTool: null,
        errorReason: event.reason,
      });
      const allDone = computeAllDone(agents);
      return {
        ...state,
        allDone,
        agents,
        events: nextEvents,
      };
    }
  }
}

export function skipOfficeAnimations(state: OfficeRunState): OfficeRunState {
  return {
    ...state,
    meetingActive: false,
  };
}
