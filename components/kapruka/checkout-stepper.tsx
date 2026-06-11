"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { logger } from "@/lib/logger";
import type { DeliveryQuote, Language, OrderResult } from "@/lib/types/shopping";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import { type CheckoutStep, useUIStore } from "@/stores/use-ui-store";
import { useAuth } from "@clerk/nextjs";
import { CheckIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { UserDeliveryProfile } from "@/lib/types/user-profile";
import { DeliveryForm } from "./delivery-form";
import { OrderSuccess } from "./order-success";

const STEPS: { id: Exclude<CheckoutStep, "cart">; label: string }[] = [
  { id: "delivery", label: "Delivery" },
  { id: "recipient", label: "Recipient" },
  { id: "payment", label: "Payment" },
];

type CheckoutStepperProps = {
  language: Language;
};

export function CheckoutStepper({ language }: CheckoutStepperProps) {
  const { isSignedIn } = useAuth();
  const { checkoutStep, setCheckoutStep, closeCartDrawer } = useUIStore();
  const { items, getTotal, clearCart } = useCartStore();
  const setShoppingField = useShoppingStore((s) => s.setShoppingField);
  const profileLoadedRef = useRef(false);

  const [city, setCity] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);

  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [senderName, setSenderName] = useState("");
  const [giftMessage, setGiftMessage] = useState("");

  useEffect(() => {
    if (!isSignedIn || profileLoadedRef.current) {
      return;
    }

    profileLoadedRef.current = true;

    void (async () => {
      try {
        const res = await fetch("/api/profile");
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as {
          profile: UserDeliveryProfile | null;
        };
        const profile = data.profile;
        if (!profile) {
          return;
        }
        setCity(profile.city);
        setRecipientName(profile.name);
        setRecipientPhone(profile.phone);
        setRecipientAddress(profile.address);
        setSenderName(profile.name);
        setShoppingField({ deliveryCity: profile.city });
      } catch (error) {
        logger.warn("checkout-stepper", "Failed to load saved profile", {
          error,
        });
      }
    })();
  }, [isSignedIn, setShoppingField]);

  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderResult | null>(null);

  const stepIndex = STEPS.findIndex((s) => s.id === checkoutStep);
  const subtotal = getTotal();
  const deliveryFee = quote?.rate ?? 0;
  const total = subtotal + deliveryFee;

  const recipientComplete =
    Boolean(recipientName) && Boolean(recipientPhone) && Boolean(recipientAddress);

  const goBack = () => {
    setOrderError(null);
    if (checkoutStep === "delivery") {
      setCheckoutStep("cart");
      return;
    }
    setCheckoutStep(STEPS[Math.max(0, stepIndex - 1)]?.id ?? "cart");
  };

  const goNext = () => {
    if (checkoutStep === "delivery") {
      // BLOCK: cannot continue without a validated delivery quote.
      if (!quote) {
        return;
      }
      setShoppingField({ deliveryCity: city, deliveryDate });
      setCheckoutStep("recipient");
      return;
    }
    if (checkoutStep === "recipient") {
      if (!recipientComplete) {
        return;
      }
      setShoppingField({ recipient: recipientName });
      setCheckoutStep("payment");
    }
  };

  const placeOrder = async () => {
    if (!quote || items.length === 0) {
      return;
    }
    setPlacing(true);
    setOrderError(null);
    try {
      const res = await fetch("/api/order", {
        body: JSON.stringify({
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
          deliveryCity: city,
          deliveryDate,
          recipientName,
          recipientPhone,
          recipientAddress,
          senderName: senderName || undefined,
          giftMessage: giftMessage || undefined,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const data = (await res.json()) as {
        ok: boolean;
        order?: OrderResult;
        error?: string;
        errorId?: string;
      };
      if (data.ok && data.order) {
        setOrder(data.order);
        clearCart();
      } else {
        logger.warn("checkout-stepper", "Order request returned not-ok", {
          status: res.status,
          errorId: data.errorId,
          itemCount: items.length,
          deliveryCity: city,
        });
        setOrderError(data.error ?? "We couldn't place your order. Please try again.");
      }
    } catch (err) {
      logger.error("checkout-stepper", "Order request failed", {
        itemCount: items.length,
        deliveryCity: city,
        error: err,
      });
      setOrderError("Something went wrong placing your order. Please try again.");
    } finally {
      setPlacing(false);
    }
  };

  const finish = () => {
    setCheckoutStep("cart");
    closeCartDrawer();
  };

  // Order confirmed — show the success screen in place of the stepper.
  if (order) {
    return (
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto">
        <OrderSuccess order={order} />
        <Button className="mt-auto" onClick={finish} type="button" variant="outline">
          Done
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto">
      <ol className="flex items-center gap-1 text-xs">
        {STEPS.map((step, i) => {
          const isDone = i < stepIndex;
          const isActive = step.id === checkoutStep;
          return (
            <li className="flex flex-1 items-center gap-1" key={step.id}>
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px]",
                  isActive && "border-primary bg-primary text-primary-foreground",
                  isDone && "border-primary bg-primary/15 text-primary"
                )}
              >
                {isDone ? <CheckIcon className="size-3" /> : i + 1}
              </span>
              <span
                className={cn(
                  "truncate",
                  isActive ? "font-medium text-foreground" : "text-muted-foreground"
                )}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>

      {checkoutStep === "delivery" && (
        <DeliveryForm
          city={city}
          date={deliveryDate}
          language={language}
          onCityChange={setCity}
          onDateChange={setDeliveryDate}
          onQuoteChange={setQuote}
          productId={items[0]?.productId}
          quote={quote}
        />
      )}

      {checkoutStep === "recipient" && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="font-medium text-sm" htmlFor="recipient-name">
              Recipient name
            </label>
            <Input
              id="recipient-name"
              onChange={(e) => setRecipientName(e.target.value)}
              value={recipientName}
            />
          </div>
          <div className="space-y-1.5">
            <label className="font-medium text-sm" htmlFor="recipient-phone">
              Recipient phone
            </label>
            <Input
              id="recipient-phone"
              inputMode="tel"
              onChange={(e) => setRecipientPhone(e.target.value)}
              placeholder="+94 7X XXX XXXX"
              value={recipientPhone}
            />
          </div>
          <div className="space-y-1.5">
            <label className="font-medium text-sm" htmlFor="recipient-address">
              Delivery address
            </label>
            <Textarea
              id="recipient-address"
              onChange={(e) => setRecipientAddress(e.target.value)}
              rows={2}
              value={recipientAddress}
            />
          </div>
          <div className="space-y-1.5">
            <label className="font-medium text-sm" htmlFor="sender-name">
              Your name (sender)
            </label>
            <Input
              id="sender-name"
              onChange={(e) => setSenderName(e.target.value)}
              value={senderName}
            />
          </div>
          <div className="space-y-1.5">
            <label className="font-medium text-sm" htmlFor="gift-message">
              Gift message (optional)
            </label>
            <Textarea
              id="gift-message"
              onChange={(e) => setGiftMessage(e.target.value)}
              placeholder="Happy birthday! With love…"
              rows={2}
              value={giftMessage}
            />
          </div>
        </div>
      )}

      {checkoutStep === "payment" && (
        <div className="space-y-3">
          <div className="space-y-1.5 rounded-lg border p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                Subtotal ({items.length} item{items.length === 1 ? "" : "s"})
              </span>
              <span>LKR {subtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Delivery</span>
              <span>LKR {deliveryFee.toLocaleString()}</span>
            </div>
            <Separator />
            <div className="flex justify-between font-semibold">
              <span>Total</span>
              <span>LKR {total.toLocaleString()}</span>
            </div>
          </div>
          <div className="space-y-0.5 text-muted-foreground text-xs">
            <p>
              Deliver to {recipientName} · {recipientPhone}
            </p>
            <p>
              {city}
              {deliveryDate ? ` · ${deliveryDate}` : ""}
            </p>
          </div>
          {orderError && <p className="text-destructive text-sm">{orderError}</p>}
        </div>
      )}

      <div className="mt-auto flex gap-2 pt-2">
        <Button onClick={goBack} type="button" variant="outline">
          Back
        </Button>
        {checkoutStep === "payment" ? (
          <Button
            className="flex-1"
            disabled={placing || items.length === 0}
            onClick={placeOrder}
            type="button"
          >
            {placing ? (
              <>
                <Spinner /> Placing order…
              </>
            ) : (
              `Place order · LKR ${total.toLocaleString()}`
            )}
          </Button>
        ) : (
          <Button
            className="flex-1"
            disabled={
              (checkoutStep === "delivery" && !quote) ||
              (checkoutStep === "recipient" && !recipientComplete)
            }
            onClick={goNext}
            type="button"
          >
            Continue
          </Button>
        )}
      </div>
    </div>
  );
}
