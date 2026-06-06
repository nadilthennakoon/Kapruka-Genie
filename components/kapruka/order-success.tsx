"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { OrderResult } from "@/lib/types/shopping";
import { CheckCircle2Icon, ExternalLinkIcon } from "lucide-react";
import { motion } from "motion/react";

export function OrderSuccess({ order }: { order: OrderResult }) {
  return (
    <motion.div
      animate={{ opacity: 1, scale: 1 }}
      initial={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      <Card className="border-primary/40 bg-primary/5">
        <CardHeader className="flex-row items-center gap-2 space-y-0">
          <CheckCircle2Icon className="size-5 text-emerald-600 dark:text-emerald-400" />
          <CardTitle className="text-base">Order placed!</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {order.orderNumber && (
            <p className="text-sm">
              Order number:{" "}
              <span className="font-mono font-semibold">
                {order.orderNumber}
              </span>
            </p>
          )}
          {order.paymentUrl ? (
            <Button asChild className="kapruka-btn-yellow w-full font-semibold">
              <a
                href={order.paymentUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                Complete payment
                <ExternalLinkIcon className="size-4" />
              </a>
            </Button>
          ) : (
            <p className="text-muted-foreground text-sm">
              We&apos;ll follow up with payment details shortly.
            </p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
