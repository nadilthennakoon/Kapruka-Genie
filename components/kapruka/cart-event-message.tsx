"use client";

import { Message, MessageContent } from "@/components/ai-elements/message";
import { type UIMessage } from "ai";
import { ShoppingCartIcon, Trash2Icon } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "motion/react";

interface CartEventMessageProps {
  message: UIMessage;
}

export function CartEventMessage({ message }: CartEventMessageProps) {
  const action = (message.metadata as any)?.action as string | undefined;

  let Icon = ShoppingCartIcon;
  let label = "Cart Update";

  if (action === "remove" || action === "clear") {
    Icon = Trash2Icon;
    label = action === "clear" ? "Cart Cleared" : "Item Removed";
  } else if (action === "add") {
    label = "Item Added";
  }

  return (
    <Message className="w-full flex justify-center my-2" from="assistant">
      <motion.div animate={{ opacity: 1, y: 0, scale: 1 }} initial={{ opacity: 0, y: 10, scale: 0.95 }} transition={{ duration: 0.3, ease: "easeOut" }} className="w-full max-w-sm">
        <MessageContent className={cn("flex flex-row items-center gap-3 overflow-hidden rounded-xl border border-border bg-card/60 px-4 py-3 shadow-sm backdrop-blur-sm")}>
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-kapruka-purple/10 text-kapruka-purple">
            <Icon className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground text-xs uppercase tracking-wider mb-0.5 opacity-80">{label}</p>
            <p className="text-sm text-foreground/90 leading-snug">{(message.parts?.find((p) => p.type === "text") as any)?.text || ""}</p>
          </div>
        </MessageContent>
      </motion.div>
    </Message>
  );
}
