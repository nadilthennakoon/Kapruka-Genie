"use client";

import { HistoryIcon } from "lucide-react";

export function GenieHistory() {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-card/50">
        <HistoryIcon className="size-7 text-muted-foreground" />
      </div>
      <div className="space-y-1.5">
        <h2 className="font-medium text-foreground text-lg">No history yet</h2>
        <p className="max-w-sm text-muted-foreground text-sm leading-relaxed">
          Your past conversations will appear here. Start chatting with Kapruka
          Genie to build your history.
        </p>
      </div>
    </div>
  );
}
