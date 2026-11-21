"use client";

import { useRef, type KeyboardEvent } from "react";
import { t } from "@/lib/i18n";
import { ROSTER_AGENTS, type RosterStationId } from "./hall-helpers";

export interface StaffRosterProps {
  activeStation?: string;
  hasChecks: boolean;
  onSelectStation: (stationId: RosterStationId) => void;
}

/**
 * Staff Roster bar in desain.md §4.4 exact order:
 * Postmaster, Inspector, Planner, Telegraphist, Examiner, Cartographer, Consul.
 * Every card prints its §0.8 capability line ("Rules engine" or "AI assistant"; none for Consul).
 */
export function StaffRoster({ activeStation, hasChecks, onSelectStation }: StaffRosterProps) {
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLButtonElement>) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % ROSTER_AGENTS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + ROSTER_AGENTS.length) % ROSTER_AGENTS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = ROSTER_AGENTS.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      btnRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <section
      id="staff-roster"
      className="roster-bar"
      aria-labelledby="staff-roster-heading"
      data-testid="staff-roster"
    >
      <div className="roster-bar__inner">
        <div className="roster-bar__header">
          <h2 id="staff-roster-heading" className="roster-bar__heading">
            Staff roster
          </h2>
          <p className="roster-bar__hint">
            Use arrow keys or Tab to move across stations. Shuttered desks are planned for later versions.
          </p>
        </div>

        <div className="roster-list" role="list">
          {ROSTER_AGENTS.map((agent, index) => {
            const isSelected = activeStation === agent.id;
            const stateLabel = agent.shuttered
              ? t("roster.state.shuttered")
              : isSelected
                ? t("roster.state.working")
                : agent.id === "planner" && !hasChecks
                  ? t("roster.state.waiting")
                  : t("roster.state.idle");

            const classes = [
              "roster-card",
              `roster-card--${agent.id}`,
              isSelected ? "roster-card--selected" : "",
              agent.shuttered ? "roster-card--shuttered" : "",
            ]
              .filter(Boolean)
              .join(" ");

            const dotClasses = [
              "roster-card__dot",
              isSelected ? "roster-card__dot--working" : "",
              agent.shuttered ? "roster-card__dot--shuttered" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <div key={agent.id} role="listitem">
                <button
                  ref={(el) => {
                    btnRefs.current[index] = el;
                  }}
                  type="button"
                  className={classes}
                  aria-pressed={isSelected}
                  aria-describedby={agent.shuttered ? `roster-shutter-${agent.id}` : undefined}
                  onClick={() => onSelectStation(agent.id)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  data-testid={`roster-card-${agent.id}`}
                >
                  <span className="roster-card__head">
                    <span className="roster-card__name">{agent.name}</span>
                    <span className={dotClasses} aria-hidden="true">
                      {agent.shuttered ? "×" : stateLabel === t("roster.state.waiting") ? "!" : ""}
                    </span>
                  </span>

                  {agent.capability ? (
                    <span className="roster-card__capability">{agent.capability}</span>
                  ) : null}

                  <span className="roster-card__state">
                    {agent.shuttered ? t("roster.notOpenYet") : stateLabel}
                  </span>

                  {agent.shuttered ? (
                    <span id={`roster-shutter-${agent.id}`} className="sr-only">
                      {t("roster.notOpenYet")}
                    </span>
                  ) : null}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
