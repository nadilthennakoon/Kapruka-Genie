"use client";

import { cn } from "@/lib/utils";
import type { OrderTimeline } from "@/lib/types/shopping";
import { CheckIcon } from "lucide-react";

/** Friendly labels for common Kapruka order status codes. */
const STATUS_LABELS: Record<string, string> = {
  pending: "Order received",
  confirmed: "Order confirmed",
  processing: "Preparing your order",
  packed: "Packed",
  dispatched: "Dispatched",
  out_for_delivery: "Out for delivery",
  shipped: "Shipped",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** Turn a raw status code into human-friendly text (never show raw JSON). */
function humanizeStatus(value: string): string {
  if (!value) return "";
  const key = value.trim().toLowerCase().replace(/\s+/g, "_");
  if (STATUS_LABELS[key]) {
    return STATUS_LABELS[key];
  }
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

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
        <p className="font-medium text-primary text-sm">
          {humanizeStatus(currentStatus)}
        </p>
      )}
      <ol className="relative space-y-4 border-border pl-6">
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
            <p className="font-medium ml-1 text-sm">
              {humanizeStatus(step.label || step.status)}
            </p>
            {step.date && (
              <p className="text-muted-foreground ml-1 text-xs">{step.date}</p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
