"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n/labels";
import type { Language } from "@/lib/types/shopping";
import { useCartStore } from "@/stores/use-cart-store";
import { useShoppingStore } from "@/stores/use-shopping-store";
import { useUIStore, type CheckoutStep } from "@/stores/use-ui-store";
import { useState } from "react";

const STEPS: CheckoutStep[] = ["delivery", "recipient", "payment"];

type CheckoutStepperProps = {
  language: Language;
};

export function CheckoutStepper({ language }: CheckoutStepperProps) {
  const { checkoutStep, setCheckoutStep } = useUIStore();
  const { getTotal, items } = useCartStore();
  const setShoppingField = useShoppingStore((s) => s.setShoppingField);

  const [city, setCity] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [giftMessage, setGiftMessage] = useState("");

  const stepIndex = STEPS.indexOf(checkoutStep);

  const goBack = () => {
    if (checkoutStep === "delivery") {
      setCheckoutStep("cart");
      return;
    }
    setCheckoutStep(STEPS[Math.max(0, stepIndex - 1)] ?? "cart");
  };

  const goNext = () => {
    if (checkoutStep === "delivery") {
      if (!city || !deliveryDate) return;
      setShoppingField({ deliveryCity: city, deliveryDate });
      setCheckoutStep("recipient");
      return;
    }
    if (checkoutStep === "recipient") {
      if (!name || !phone || !address) return;
      setShoppingField({
        recipient: `${name} · ${phone} · ${address}${giftMessage ? ` · ${giftMessage}` : ""}`,
      });
      setCheckoutStep("payment");
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto">
      <div className="flex gap-2 text-xs">
        {STEPS.map((step, i) => (
          <span
            className={
              step === checkoutStep
                ? "font-semibold text-primary"
                : "text-muted-foreground"
            }
            key={step}
          >
            {i + 1}. {step}
          </span>
        ))}
      </div>

      {checkoutStep === "delivery" && (
        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium" htmlFor="city">
              Delivery city
            </label>
            <Input
              id="city"
              onChange={(e) => setCity(e.target.value)}
              placeholder="Colombo"
              value={city}
            />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="date">
              Delivery date
            </label>
            <Input
              id="date"
              onChange={(e) => setDeliveryDate(e.target.value)}
              type="date"
              value={deliveryDate}
            />
          </div>
          <p className="text-muted-foreground text-xs">
            Ask Genie to validate delivery with kapruka_check_delivery before
            placing your order.
          </p>
        </div>
      )}

      {checkoutStep === "recipient" && (
        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium" htmlFor="name">
              Recipient name
            </label>
            <Input id="name" onChange={(e) => setName(e.target.value)} value={name} />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="phone">
              Phone
            </label>
            <Input id="phone" onChange={(e) => setPhone(e.target.value)} value={phone} />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="address">
              Address
            </label>
            <Input
              id="address"
              onChange={(e) => setAddress(e.target.value)}
              value={address}
            />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="gift">
              Gift message (optional)
            </label>
            <Input
              id="gift"
              onChange={(e) => setGiftMessage(e.target.value)}
              value={giftMessage}
            />
          </div>
        </div>
      )}

      {checkoutStep === "payment" && (
        <div className="space-y-2 text-sm">
          <p>
            {items.length} item(s) — LKR {getTotal().toLocaleString()}
          </p>
          <p className="text-muted-foreground">
            Tell Genie &quot;I&apos;m ready to checkout&quot; to create your order
            and get a payment link.
          </p>
        </div>
      )}

      <div className="mt-auto flex gap-2">
        <Button onClick={goBack} type="button" variant="outline">
          Back
        </Button>
        {checkoutStep !== "payment" && (
          <Button className="flex-1" onClick={goNext} type="button">
            {t(language, "checkout")}
          </Button>
        )}
      </div>
    </div>
  );
}
