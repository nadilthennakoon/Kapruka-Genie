"use client";

import { useEffect, type ReactNode } from "react";
import type { ChatStatus, DynamicToolUIPart, ToolUIPart, UIMessage } from "ai";
import { getToolName, isToolUIPart } from "ai";
import { Loader } from "@/components/ai-elements/loader";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/components/ai-elements/reasoning";
import { Shimmer } from "@/components/ai-elements/shimmer";
import type { KaprukaToolName } from "@/lib/ai/tool-names";
import {
  parseDeliveryQuote,
  parseOrderResult,
  parseOrderTimeline,
  parseProduct,
  parseSearchResults,
} from "@/lib/kapruka/parsers";
import {
  extractSearchLimit,
  extractSearchQuery,
  filterProductsForContext,
} from "@/lib/kapruka/product-relevance";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import type { OrderResult, Product } from "@/lib/types/shopping";
import { SparklesIcon } from "lucide-react";
import { DeliveryQuoteCard } from "./delivery-quote-card";
import { OrderSuccess } from "./order-success";
import { OrderTimelineView } from "./order-timeline";
import { ProductCard } from "./product-card";
import { ProductGrid } from "./product-grid";

type ToolPart = ToolUIPart | DynamicToolUIPart;

const TOOL_LABELS: Record<string, string> = {
  kapruka_search_products: "Searching products",
  kapruka_get_product: "Loading product",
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
    <div className="flex w-full min-w-0 flex-row gap-3 rounded-xl border border-border border-l-4 border-l-kapruka-yellow bg-card p-3 shadow-sm">
      <div className="size-20 shrink-0 animate-pulse rounded-lg bg-muted sm:size-24" />
      <div className="min-w-0 flex-1 space-y-2 py-0.5">
        <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-3 w-full animate-pulse rounded bg-muted" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
        <div className="h-8 w-full animate-pulse rounded bg-muted sm:w-24" />
      </div>
    </div>
  );
}

function ToolLoadingIndicator({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2">
      <Loader className="text-kapruka-yellow" size={14} />
      <Shimmer className="text-primary text-sm">{`${label}…`}</Shimmer>
    </div>
  );
}

function ProductLoadingSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-3">
      <ToolLoadingIndicator label={label} />
      <div className="flex w-full min-w-0 flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

const clearedOrders = new Set<string>();

function OrderSuccessTool({
  order,
  orderKey,
}: {
  order: OrderResult;
  orderKey: string;
}) {
  useEffect(() => {
    if (clearedOrders.has(orderKey)) {
      return;
    }
    clearedOrders.add(orderKey);
    useCartStore.getState().clearCart();
  }, [orderKey]);

  return <OrderSuccess order={order} />;
}

function SearchProductsGrid({ part }: { part: ToolPart }) {
  const journeyFields = useShoppingStore((s) => s.journey.fields);
  const recipient = useShoppingStore((s) => s.recipient);

  const products = filterProductsForContext(
    parseSearchResults(part.output),
    {
      searchQuery: extractSearchQuery(part.input),
      recipient:
        typeof journeyFields.recipient === "string"
          ? journeyFields.recipient
          : recipient,
      preferences:
        typeof journeyFields.preferences === "string"
          ? journeyFields.preferences
          : undefined,
      occasion:
        typeof journeyFields.occasion === "string"
          ? journeyFields.occasion
          : undefined,
    },
    extractSearchLimit(part.input) ?? 5
  );

  return <ProductGrid products={products} />;
}

const toolRenderers: Partial<
  Record<KaprukaToolName, (part: ToolPart) => ReactNode>
> = {
  kapruka_search_products: (part) => <SearchProductsGrid part={part} />,
  kapruka_get_product: (part) => {
    const product = parseProduct(part.output);
    if (!product) return null;
    return <ProductCard expanded product={product} />;
  },
  kapruka_check_delivery: (part) => {
    const quote = parseDeliveryQuote(part.output);
    if (!quote) return null;
    return <DeliveryQuoteCard quote={quote} />;
  },
  kapruka_create_order: (part) => {
    const order = parseOrderResult(part.output);
    if (!order) return null;
    const orderKey = order.orderNumber || part.toolCallId;
    return <OrderSuccessTool order={order} orderKey={orderKey} />;
  },
  kapruka_track_order: (part) => {
    const timeline = parseOrderTimeline(part.output);
    if (!timeline) return null;
    return <OrderTimelineView timeline={timeline} />;
  },
};

function ToolPartView({ part }: { part: ToolPart }) {
  const name = getToolName(part);
  const renderer = toolRenderers[name as KaprukaToolName];

  if (renderer && part.state === "output-available") {
    return <>{renderer(part)}</>;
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

  if (PRODUCT_TOOLS.has(name)) {
    return <ProductLoadingSkeleton label={toolLabel(name)} />;
  }

  return <ToolLoadingIndicator label={toolLabel(name)} />;
}

function getLastTextPartIndex(parts: UIMessage["parts"]): number {
  for (let i = parts.length - 1; i >= 0; i--) {
    if (parts[i].type === "text") {
      return i;
    }
  }
  return -1;
}

export interface MessageRendererProps {
  message: UIMessage;
  status?: ChatStatus;
  isLastMessage?: boolean;
}

export function MessageRenderer({
  message,
  status,
  isLastMessage = false,
}: MessageRendererProps) {
  const isAssistant = message.role === "assistant";
  const isStreaming =
    isLastMessage && isAssistant && status === "streaming";
  const lastTextPartIndex = getLastTextPartIndex(message.parts);

  // Collect all products from multiple tool calls into a unified list
  const allProducts: Array<{ products: Product[]; toolCallId: string }> = [];
  const productToolIndices = new Set<number>();

  message.parts.forEach((part, index) => {
    if (!isToolUIPart(part)) return;
    const name = getToolName(part);
    
    if (name === "kapruka_search_products" && part.state === "output-available") {
      const journeyFields = useShoppingStore.getState().journey.fields;
      const recipient = useShoppingStore.getState().recipient;

      const products = filterProductsForContext(
        parseSearchResults(part.output),
        {
          searchQuery: extractSearchQuery(part.input),
          recipient:
            typeof journeyFields.recipient === "string"
              ? journeyFields.recipient
              : recipient,
          preferences:
            typeof journeyFields.preferences === "string"
              ? journeyFields.preferences
              : undefined,
          occasion:
            typeof journeyFields.occasion === "string"
              ? journeyFields.occasion
              : undefined,
        },
        extractSearchLimit(part.input) ?? 5
      );

      if (products.length > 0) {
        allProducts.push({ products, toolCallId: part.toolCallId });
        productToolIndices.add(index);
      }
    }
  });

  // If we have multiple product searches, render them as a unified grid
  const shouldRenderUnifiedGrid = allProducts.length > 1;
  let unifiedGridRendered = false;

  return (
    <Message
      className={cn(isAssistant ? "max-w-full" : undefined)}
      from={message.role}
    >
      {isAssistant && (
        <div className="mb-1 flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-full bg-kapruka-purple text-primary-foreground">
            <SparklesIcon className="size-3.5" />
          </span>
          <span className="font-medium text-kapruka-purple text-xs">
            Kapruka Genie
          </span>
        </div>
      )}
      <MessageContent
        className={cn(
          isAssistant &&
            "w-full max-w-full overflow-visible rounded-2xl rounded-tl-sm border border-border/60 border-l-4 border-l-kapruka-purple bg-card/80 px-4 py-3 backdrop-blur-sm",
          !isAssistant &&
            "rounded-2xl rounded-tr-sm bg-kapruka-purple px-4 py-3 text-primary-foreground"
        )}
      >
        {message.parts.map((part, index) => {
          const key = `${message.id}-${index}`;

          if (part.type === "text") {
            return (
              <MessageResponse
                isAnimating={isStreaming && index === lastTextPartIndex}
                key={key}
              >
                {part.text}
              </MessageResponse>
            );
          }

          if (part.type === "reasoning" && part.text) {
            const reasoningStreaming =
              isStreaming &&
              index === message.parts.length - 1 &&
              part.state === "streaming";

            return (
              <Reasoning
                isStreaming={reasoningStreaming}
                key={key}
              >
                <ReasoningTrigger />
                <ReasoningContent>{part.text}</ReasoningContent>
              </Reasoning>
            );
          }

          if (isToolUIPart(part)) {
            // Skip individual product tool renders if we're showing unified grid
            if (shouldRenderUnifiedGrid && productToolIndices.has(index)) {
              // Render the unified grid only once, after the first product tool
              if (!unifiedGridRendered && index === Math.min(...productToolIndices)) {
                unifiedGridRendered = true;
                const combinedProducts = allProducts.flatMap((p) => p.products);
                return <ProductGrid key={key} products={combinedProducts} />;
              }
              return null;
            }

            return <ToolPartView key={key} part={part} />;
          }

          return null;
        })}
      </MessageContent>
    </Message>
  );
}
