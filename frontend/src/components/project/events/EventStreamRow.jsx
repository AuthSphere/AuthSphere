import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CATEGORY_BADGES,
  LEVEL_STYLES,
  formatEventTime,
} from "./eventStreamUtils";

export const EventStreamRow = ({ event, onInspect }) => {
  const levelStyle = LEVEL_STYLES[event.level] || LEVEL_STYLES.INFO;
  const LevelIcon = levelStyle.Icon;
  const categoryClass = CATEGORY_BADGES[event.type] || CATEGORY_BADGES.SYS;

  return (
    <li className="px-4 py-2.5 hover:bg-white/[0.025] transition-colors flex flex-col md:flex-row md:items-center gap-2 md:gap-3">
      {/* Timestamp + Badges */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <time
          dateTime={event.timestamp}
          className="tabular-nums whitespace-nowrap text-zinc-400"
        >
          {formatEventTime(event.timestamp)}
        </time>

        <span
          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap ${levelStyle.badge}`}
        >
          <LevelIcon className="h-3 w-3" aria-hidden="true" />
          {event.level}
        </span>

        <span
          className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide whitespace-nowrap ${categoryClass}`}
        >
          {event.type}
        </span>

        <span
          className={`font-semibold whitespace-nowrap ${levelStyle.eventText}`}
        >
          {event.eventName}
        </span>
      </div>

      {/* Message + Metadata Pills */}
      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-zinc-200 font-sans text-xs">{event.summary}</span>

        {event.meta?.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {event.meta.map((entry) => (
              <span
                key={entry.key}
                className="inline-flex items-center gap-1 rounded bg-(--code-surface) border border-(--code-border) px-1.5 py-0.5 text-[11px] text-zinc-300 max-w-full"
              >
                <span className="text-zinc-400">{entry.key}:</span>
                <span className="truncate max-w-[180px]">{entry.value}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Inspect Payload Trigger */}
      <div className="shrink-0 flex justify-end">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => onInspect(event)}
          aria-label={`Inspect JSON payload for ${event.eventName} at ${formatEventTime(event.timestamp)}`}
          className="h-7 px-2 font-mono text-[11px] text-zinc-400 hover:text-zinc-100 hover:bg-white/5 gap-1"
        >
          <Eye className="h-3 w-3" aria-hidden="true" />
          JSON
        </Button>
      </div>
    </li>
  );
};
