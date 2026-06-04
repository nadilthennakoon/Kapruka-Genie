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

const PRODUCT_TOOLS = new Set([
  "kapruka_search_products",
  "kapruka_get_product",
]);

function ProductCardSkeleton() {
  return (
    <div className="flex w-full max-w-sm flex-col overflow-hidden rounded-xl border bg-card">
      <div className="aspect-[4/3] w-full animate-pulse bg-muted" />
      <div className="space-y-2 p-4">
        <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-3 w-full animate-pulse rounded bg-muted" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
        <div className="mt-3 h-8 w-full animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}

function ProductLoadingSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-2">
      <Shimmer className="text-sm">{`${label}…`}</Shimmer>
      <div className="flex gap-3 overflow-hidden">
        {[0, 1, 2].map((i) => (
          <div className="shrink-0 basis-full sm:basis-1/2 lg:basis-1/3" key={i}>
            <ProductCardSkeleton />
          </div>
        ))}
      </div>
    </div>
  );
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

  // Loading: show product skeletons for catalog tools, a shimmer label otherwise.
  if (PRODUCT_TOOLS.has(name)) {
    return <ProductLoadingSkeleton label={toolLabel(name)} />;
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
