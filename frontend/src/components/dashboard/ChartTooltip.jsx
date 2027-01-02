import { format, isValid } from "date-fns";

export const ChartTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const formattedDate =
      label && isValid(new Date(label))
        ? format(new Date(label), "MMM dd, yyyy")
        : label || "";

    return (
      <div className="bg-popover text-popover-foreground border border-border rounded-md p-3 shadow-md font-mono text-xs">
        <p className="text-[11px] text-muted-foreground mb-1">
          {formattedDate}
        </p>
        <p className="font-semibold text-foreground flex items-center gap-1.5 tabular-nums">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>{payload[0].value} Authentications</span>
        </p>
      </div>
    );
  }
  return null;
};

export default ChartTooltip;
