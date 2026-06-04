"use client";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { logger } from "@/lib/logger";
import type { DeliveryQuote, Language } from "@/lib/types/shopping";
import { cn } from "@/lib/utils";
import { ChevronsUpDownIcon, MapPinIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { DeliveryQuoteCard } from "./delivery-quote-card";

type DeliveryFormProps = {
  language: Language;
  city: string;
  date: string;
  quote: DeliveryQuote | null;
  /** Primary perishable product to validate delivery for (optional). */
  productId?: string;
  onCityChange: (city: string) => void;
  onDateChange: (date: string) => void;
  onQuoteChange: (quote: DeliveryQuote | null) => void;
};

const todayIso = () => new Date().toISOString().slice(0, 10);

export function DeliveryForm({
  city,
  date,
  quote,
  productId,
  onCityChange,
  onDateChange,
  onQuoteChange,
}: DeliveryFormProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [cities, setCities] = useState<string[]>([]);
  const [loadingCities, setLoadingCities] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Debounced delivery-city autocomplete via /api/delivery (GET).
  useEffect(() => {
    if (!open) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingCities(true);
      try {
        const res = await fetch(
          `/api/delivery?city=${encodeURIComponent(search)}`,
          { signal: controller.signal }
        );
        const data = (await res.json()) as { cities?: string[] };
        setCities(data.cities ?? []);
      } catch (err) {
        // Aborted or network error — leave the existing list in place.
        // Aborts are expected on rapid typing, so don't log them as errors.
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          logger.warn("delivery-form", "City autocomplete request failed", {
            error: err,
          });
        }
      } finally {
        setLoadingCities(false);
      }
    }, 250);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [search, open]);

  const resetQuote = useCallback(() => {
    setError(null);
    onQuoteChange(null);
  }, [onQuoteChange]);

  const checkDelivery = useCallback(async () => {
    if (!city || !date) {
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const res = await fetch("/api/delivery", {
        body: JSON.stringify({ city, date, productId }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const data = (await res.json()) as {
        ok: boolean;
        quote?: DeliveryQuote;
        error?: string;
      };
      if (data.ok && data.quote) {
        onQuoteChange(data.quote);
      } else {
        onQuoteChange(null);
        setError(data.error ?? "Delivery is not available for that selection.");
      }
    } catch (err) {
      logger.error("delivery-form", "Delivery check request failed", {
        city,
        hasDate: Boolean(date),
        error: err,
      });
      onQuoteChange(null);
      setError("We couldn't check delivery right now. Please try again.");
    } finally {
      setChecking(false);
    }
  }, [city, date, productId, onQuoteChange]);

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <span className="font-medium text-sm">Delivery city</span>
        <Popover onOpenChange={setOpen} open={open}>
          <PopoverTrigger asChild>
            <Button
              className="w-full justify-between font-normal"
              type="button"
              variant="outline"
            >
              <span
                className={cn(
                  "flex items-center gap-2 truncate",
                  !city && "text-muted-foreground"
                )}
              >
                <MapPinIcon className="size-4 shrink-0" />
                {city || "Select a delivery city"}
              </span>
              <ChevronsUpDownIcon className="size-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-(--radix-popover-trigger-width) p-0"
          >
            <Command shouldFilter={false}>
              <CommandInput
                onValueChange={setSearch}
                placeholder="Search cities…"
                value={search}
              />
              <CommandList>
                {loadingCities ? (
                  <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground text-sm">
                    <Spinner /> Finding cities…
                  </div>
                ) : (
                  <>
                    <CommandEmpty>No cities found.</CommandEmpty>
                    <CommandGroup>
                      {cities.map((name) => (
                        <CommandItem
                          key={name}
                          onSelect={() => {
                            onCityChange(name);
                            resetQuote();
                            setOpen(false);
                          }}
                          value={name}
                        >
                          {name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </>
                )}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      <div className="space-y-1.5">
        <label className="font-medium text-sm" htmlFor="delivery-date">
          Delivery date
        </label>
        <Input
          id="delivery-date"
          min={todayIso()}
          onChange={(e) => {
            onDateChange(e.target.value);
            resetQuote();
          }}
          type="date"
          value={date}
        />
      </div>

      <Button
        className="w-full"
        disabled={!city || !date || checking}
        onClick={checkDelivery}
        type="button"
        variant="secondary"
      >
        {checking ? (
          <>
            <Spinner /> Checking delivery…
          </>
        ) : quote ? (
          "Re-check delivery"
        ) : (
          "Check delivery"
        )}
      </Button>

      {error && <p className="text-destructive text-sm">{error}</p>}
      {quote && <DeliveryQuoteCard quote={quote} />}
    </div>
  );
}
