"use client";

import { cn } from "@/lib/utils";
import type { OrderTimeline } from "@/lib/types/shopping";
import { CheckIcon } from "lucide-react";

export function OrderTimelineView({ timeline }: { timeline: OrderTimeline }) {
  const { orderNumber, currentStatus, steps } = timeline;
  if (steps.length === 0 && !currentStatus) return null;

  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      {orderNumber && (
        <p className="font-mono text-sm">
          Order <span className="font-semibold">{orderNumber}</span>
        </p>
      )}
      {currentStatus && (
        <p className="text-muted-foreground text-sm">{currentStatus}</p>
      )}
      <ol className="relative space-y-4 border-l border-border pl-6">
        {steps.map((step, index) => (
          <li className="relative" key={`${step.label}-${index}`}>
            <span
              className={cn(
                "absolute -left-[1.6rem] flex size-6 items-center justify-center rounded-full border bg-background text-xs",
                step.completed &&
                  "border-primary bg-primary text-primary-foreground"
              )}
            >
              {step.completed ? (
                <CheckIcon className="size-3" />
              ) : (
                index + 1
              )}
            </span>
            <p className="font-medium text-sm">{step.label}</p>
            {step.date && (
              <p className="text-muted-foreground text-xs">{step.date}</p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
