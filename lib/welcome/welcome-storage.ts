const STORAGE_KEY = "kapruka-genie-welcome-dismissed";

export function hasSeenWelcome(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markWelcomeSeen(): void {
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // Private mode or quota — dialog may reappear next visit.
  }
}
