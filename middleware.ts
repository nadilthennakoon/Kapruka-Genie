import { clerkMiddleware } from "@clerk/nextjs/server";

/**
 * Clerk middleware — app routes stay public so guests can chat without signing in.
 * Conversation API routes enforce auth via `auth()` in each handler.
 */
export default clerkMiddleware();

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
