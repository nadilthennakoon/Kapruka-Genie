"use client";

import { SignInButton } from "@clerk/nextjs";
import Image from "next/image";
import { SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import {
  WELCOME_ACTIONS,
  WELCOME_COPY,
} from "@/lib/welcome/welcome-copy";
import { markWelcomeSeen } from "@/lib/welcome/welcome-storage";

type WelcomeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSignedIn: boolean;
  onBeforeSignIn?: () => void;
};

function dismissWelcome(onOpenChange: (open: boolean) => void): void {
  markWelcomeSeen();
  onOpenChange(false);
}

export function WelcomeDialog({
  open,
  onOpenChange,
  isSignedIn,
  onBeforeSignIn,
}: WelcomeDialogProps) {
  return (
    <Dialog
      onOpenChange={(next) => {
        if (!next) {
          markWelcomeSeen();
        }
        onOpenChange(next);
      }}
      open={open}
    >
      <DialogContent className="flex max-h-[min(90dvh,42rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <div className="shrink-0 border-b bg-kapruka-purple/5 px-6 pt-6 pb-4">
          <DialogHeader className="gap-3 text-left">
            <div className="flex items-center gap-3">
              <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm">
                <Image
                  alt=""
                  aria-hidden
                  className="object-cover"
                  fill
                  sizes="48px"
                  src="/hero-image.png"
                  unoptimized
                />
              </div>
              <div className="min-w-0">
                <DialogTitle className="flex items-center gap-1.5 text-base sm:text-lg">
                  <SparklesIcon
                    aria-hidden
                    className="size-4 shrink-0 text-kapruka-yellow"
                  />
                  Kapruka Genie
                </DialogTitle>
                <DialogDescription className="text-xs sm:text-sm">
                  Your AI shopping concierge for gifts, cakes & flowers across
                  Sri Lanka
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {WELCOME_COPY.map((block, index) => (
            <section key={block.languageLabel}>
              {index > 0 ? <Separator className="mb-5" /> : null}
              <p className="mb-2 font-medium text-[11px] text-kapruka-purple uppercase tracking-wide">
                {block.languageLabel}
              </p>
              <h3 className="mb-2 font-medium text-foreground text-sm leading-snug">
                {block.title}
              </h3>
              <p className="mb-3 text-muted-foreground text-sm leading-relaxed">
                {block.intro}
              </p>
              <ul className="mb-3 list-disc space-y-1.5 pl-4 text-muted-foreground text-sm leading-relaxed">
                {block.capabilities.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className="rounded-lg border border-kapruka-yellow/40 bg-kapruka-yellow/10 px-3 py-2 text-foreground text-sm leading-relaxed">
                <span className="font-medium">Sign in: </span>
                {block.signInAdvantages}
              </p>
            </section>
          ))}
        </div>

        <DialogFooter className="shrink-0 gap-2 border-t bg-muted/30 px-6 py-4 sm:justify-stretch">
          {!isSignedIn ? (
            <>
              <SignInButton mode="modal">
                <Button
                  className="w-full sm:flex-1"
                  onPointerDown={onBeforeSignIn}
                  type="button"
                >
                  {WELCOME_ACTIONS.signIn}
                </Button>
              </SignInButton>
              <Button
                className="w-full sm:flex-1"
                onClick={() => dismissWelcome(onOpenChange)}
                type="button"
                variant="outline"
              >
                {WELCOME_ACTIONS.continueGuest}
              </Button>
            </>
          ) : (
            <Button
              className="w-full"
              onClick={() => dismissWelcome(onOpenChange)}
              type="button"
            >
              {WELCOME_ACTIONS.getStarted}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
