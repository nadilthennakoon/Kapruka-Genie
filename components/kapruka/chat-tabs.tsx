"use client";

import { cn } from "@/lib/utils";

export type ChatTab = "chat" | "history";

type ChatTabsProps = {
  active: ChatTab;
  onChange: (tab: ChatTab) => void;
};

const TABS: { id: ChatTab; label: string }[] = [
  { id: "chat", label: "Chat" },
  { id: "history", label: "History" },
];

export function ChatTabs({ active, onChange }: ChatTabsProps) {
  return (
    <nav
      aria-label="Chat navigation"
      className="flex shrink-0 justify-center gap-1 px-4"
    >
      {TABS.map((tab) => {
        const isActive = active === tab.id;
        return (
          <button
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "relative px-5 py-3 text-sm transition-colors",
              isActive
                ? "font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
            key={tab.id}
            onClick={() => onChange(tab.id)}
            type="button"
          >
            {tab.label}
            {isActive && (
              <span
                aria-hidden
                className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-kapruka-yellow"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
