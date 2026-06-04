"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { OrderResult } from "@/lib/types/shopping";

export function OrderSuccess({ order }: { order: OrderResult }) {
  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardHeader>
        <CardTitle className="text-base">Order placed</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm">
          Order number:{" "}
          <span className="font-mono font-semibold">{order.orderNumber}</span>
        </p>
        <Button asChild className="w-full">
          <a href={order.paymentUrl} rel="noopener noreferrer" target="_blank">
            Complete payment
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}
