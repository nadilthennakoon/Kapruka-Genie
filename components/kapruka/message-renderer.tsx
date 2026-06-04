"use client";

import type { ReactNode } from "react";
import type { DynamicToolUIPart, ToolUIPart, UIMessage } from "ai";
import { getToolName, isToolUIPart } from "ai";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import type { KaprukaToolName } from "@/lib/ai/tool-schemas";
import {
  parseDeliveryQuote,
  parseOrderResult,
  parseOrderTimeline,
  parseProduct,
  parseSearchResults,
} from "@/lib/kapruka/parsers";
import { useShoppingStore } from "@/stores/use-shopping-store";
import { DeliveryQuoteCard } from "./delivery-quote-card";
import { OrderSuccess } from "./order-success";
import { OrderTimelineView } from "./order-timeline";
import { ProductCard } from "./product-card";
import { ProductCarousel } from "./product-carousel";

type ToolPart = ToolUIPart | DynamicToolUIPart;

interface ToolRendererContext {
  label: string;
  language: ReturnType<typeof useShoppingStore.getState>["language"];
}

const TOOL_LABELS: Record<string, string> = {
  kapruka_search_products: "Searching products",
  kapruka_get_product: "Loading product",
  kapruka_list_categories: "Loading categories",
  kapruka_list_delivery_cities: "Finding delivery cities",
  kapruka_check_delivery: "Checking delivery",
  kapruka_create_order: "Placing your order",
  kapruka_track_order: "Tracking your order",
};

function toolLabel(name: string): string {
  return TOOL_LABELS[name] ?? "Working";
}

const toolRenderers: Partial<
  Record<KaprukaToolName, (part: ToolPart, ctx: ToolRendererContext) => ReactNode>
> = {
  kapruka_search_products: (part, ctx) => {
    const products = parseSearchResults(part.output).slice(0, 5);
    return (
      <ProductCarousel language={ctx.language} products={products} />
    );
  },
  kapruka_get_product: (part, ctx) => {
    const product = parseProduct(part.output);
    if (!product) return null;
    return <ProductCard expanded language={ctx.language} product={product} />;
  },
  kapruka_check_delivery: (part) => {
    const quote = parseDeliveryQuote(part.output);
    if (!quote) return null;
    return <DeliveryQuoteCard quote={quote} />;
  },
  kapruka_create_order: (part) => {
    const order = parseOrderResult(part.output);
    if (!order) return null;
    return <OrderSuccess order={order} />;
  },
  kapruka_track_order: (part) => {
    const timeline = parseOrderTimeline(part.output);
    if (!timeline) return null;
    return <OrderTimelineView timeline={timeline} />;
  },
};

function ToolPartView({ part }: { part: ToolPart }) {
  const language = useShoppingStore((s) => s.language);
  const name = getToolName(part);
  const renderer = toolRenderers[name as KaprukaToolName];
  const ctx = { label: toolLabel(name), language };

  if (renderer && part.state === "output-available") {
    return <>{renderer(part, ctx)}</>;
  }

  if (part.state === "output-error") {
    return (
      <p className="text-destructive text-sm">
        Sorry, something went wrong with that. Please try again in a moment.
      </p>
    );
  }

  if (part.state === "output-available") {
    return (
      <p className="text-muted-foreground text-sm">
        {`${toolLabel(name)} — done.`}
      </p>
    );
  }

  return <Shimmer className="text-sm">{`${toolLabel(name)}…`}</Shimmer>;
}

export interface MessageRendererProps {
  message: UIMessage;
}

export function MessageRenderer({ message }: MessageRendererProps) {
  return (
    <Message from={message.role}>
      <MessageContent>
        {message.parts.map((part, index) => {
          const key = `${message.id}-${index}`;

          if (part.type === "text") {
            return <MessageResponse key={key}>{part.text}</MessageResponse>;
          }

          if (part.type === "reasoning" && part.text) {
            return (
              <p
                className="text-muted-foreground text-xs italic"
                key={key}
              >
                {part.text}
              </p>
            );
          }

          if (isToolUIPart(part)) {
            return <ToolPartView key={key} part={part} />;
          }

          return null;
        })}
      </MessageContent>
    </Message>
  );
}
