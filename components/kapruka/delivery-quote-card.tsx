"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DeliveryQuote } from "@/lib/types/shopping";

export function DeliveryQuoteCard({ quote }: { quote: DeliveryQuote }) {
  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Delivery quote</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 text-sm">
        {quote.city && <p>City: {quote.city}</p>}
        {quote.date && <p>Date: {quote.date}</p>}
        <p className="font-medium">Rate: LKR {quote.rate.toLocaleString()}</p>
        {quote.perishableWarning && (
          <p className="text-amber-700 dark:text-amber-400">
            {quote.perishableWarning}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
