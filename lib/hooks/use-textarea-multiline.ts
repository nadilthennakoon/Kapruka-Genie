"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

function isTextareaMultiline(el: HTMLTextAreaElement): boolean {
  if (el.value.includes("\n")) {
    return true;
  }

  const style = getComputedStyle(el);
  const minHeight = Number.parseFloat(style.minHeight);
  const singleLineShell = Number.isFinite(minHeight) ? minHeight : 52;

  // field-sizing-content grows clientHeight with content, so compare against
  // the single-line shell height instead of clientHeight.
  return el.scrollHeight > singleLineShell + 4;
}

/** True when the textarea inside `containerRef` has grown past a single line. */
export function useTextareaMultiline(
  containerRef: RefObject<HTMLElement | null>,
  textareaSelector = 'textarea[name="message"]'
): boolean {
  const [isMultiline, setIsMultiline] = useState(false);

  const sync = useCallback(() => {
    const el = containerRef.current?.querySelector(textareaSelector);
    if (!(el instanceof HTMLTextAreaElement)) {
      setIsMultiline(false);
      return;
    }
    setIsMultiline(isTextareaMultiline(el));
  }, [containerRef, textareaSelector]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const textarea = container.querySelector(textareaSelector);
    if (!(textarea instanceof HTMLTextAreaElement)) {
      return;
    }

    sync();

    const observer = new ResizeObserver(sync);
    observer.observe(textarea);
    textarea.addEventListener("input", sync);

    return () => {
      observer.disconnect();
      textarea.removeEventListener("input", sync);
    };
  }, [containerRef, sync, textareaSelector]);

  return isMultiline;
}
