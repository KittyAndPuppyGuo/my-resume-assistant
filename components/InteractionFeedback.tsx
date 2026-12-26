"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const SHOW_DELAY_MS = 260;
const MAX_WAIT_MS = 15_000;
const INTERACTIVE_SELECTOR = [
  "button",
  "a[href]",
  "input[type='submit']",
  "input[type='button']",
  "[role='button']",
  "[role='tab']",
  "[role='menuitem']",
].join(",");

function ignoredHref(anchor: HTMLAnchorElement) {
  const href = anchor.getAttribute("href")?.trim() ?? "";
  if (
    !href ||
    href.startsWith("#") ||
    /^(javascript:|mailto:|tel:)/i.test(href)
  ) {
    return true;
  }
  try {
    const url = new URL(anchor.href, window.location.href);
    if (
      url.origin === window.location.origin &&
      url.pathname === window.location.pathname &&
      url.search === window.location.search &&
      url.hash === window.location.hash
    ) {
      return true;
    }
  } catch {
    return true;
  }
  const target = anchor.getAttribute("target");
  return Boolean(
    (target && target.toLowerCase() !== "_self") ||
      anchor.hasAttribute("download"),
  );
}

function findInteractiveTarget(event: MouseEvent): HTMLElement | null {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    !(event.target instanceof Element)
  ) {
    return null;
  }
  const target = event.target.closest<HTMLElement>(INTERACTIVE_SELECTOR);
  if (
    !target ||
    target.closest("[data-no-wait-feedback]") ||
    target.matches(":disabled") ||
    target.getAttribute("aria-disabled") === "true" ||
    target.getAttribute("aria-selected") === "true" ||
    target.getAttribute("aria-pressed") === "true" ||
    target.getAttribute("aria-current") === "page" ||
    target.classList.contains("active") ||
    target.classList.contains("is-active")
  ) {
    return null;
  }
  const submitForm =
    target instanceof HTMLButtonElement && target.type === "submit"
      ? target.form
      : target instanceof HTMLInputElement && target.type === "submit"
        ? target.form
        : null;
  if (submitForm && !submitForm.checkValidity()) {
    return null;
  }
  if (target instanceof HTMLAnchorElement && ignoredHref(target)) {
    return null;
  }
  return target;
}

function belongsToFeedback(node: Node | null) {
  if (!node) return false;
  const element =
    node instanceof Element ? node : (node.parentElement as Element | null);
  return Boolean(element?.closest("#interaction-feedback"));
}

export default function InteractionFeedback() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let active = false;
    let shown = false;
    let showTimer: number | null = null;
    let maxTimer: number | null = null;
    let pendingElement: HTMLElement | null = null;

    const observer = new MutationObserver((mutations) => {
      if (!active) return;
      const hasVisibleChange = mutations.some(
        (mutation) =>
          !belongsToFeedback(mutation.target) &&
          (mutation.type === "childList" ||
            mutation.type === "characterData" ||
            mutation.type === "attributes"),
      );
      if (hasVisibleChange) finishWaiting();
    });

    function finishWaiting() {
      if (!active) return;
      active = false;
      observer.disconnect();
      if (showTimer !== null) window.clearTimeout(showTimer);
      if (maxTimer !== null) window.clearTimeout(maxTimer);
      showTimer = null;
      maxTimer = null;
      pendingElement?.removeAttribute("data-interaction-pending");
      pendingElement = null;
      if (shown) {
        shown = false;
        setVisible(false);
      }
    }

    function handleClick(event: MouseEvent) {
      const target = findInteractiveTarget(event);
      if (!target) return;
      if (active) finishWaiting();

      active = true;
      pendingElement = target;
      target.setAttribute("data-interaction-pending", "true");

      observer.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          "class",
          "disabled",
          "hidden",
          "open",
          "aria-selected",
          "aria-expanded",
          "aria-hidden",
        ],
      });

      showTimer = window.setTimeout(() => {
        if (!active) return;
        shown = true;
        setVisible(true);
      }, SHOW_DELAY_MS);
      maxTimer = window.setTimeout(finishWaiting, MAX_WAIT_MS);
    }

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", finishWaiting);
    window.addEventListener("pageshow", finishWaiting);

    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", finishWaiting);
      window.removeEventListener("pageshow", finishWaiting);
      observer.disconnect();
      if (showTimer !== null) window.clearTimeout(showTimer);
      if (maxTimer !== null) window.clearTimeout(maxTimer);
      pendingElement?.removeAttribute("data-interaction-pending");
      if (shown) setVisible(false);
    };
  }, [pathname]);

  return (
    <div
      id="interaction-feedback"
      className={`interaction-feedback ${visible ? "is-visible" : ""}`}
      aria-hidden={!visible}
    >
      {visible ? (
        <div
          className="interaction-feedback-pill"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="interaction-feedback-spinner" aria-hidden="true" />
          <span>请稍候…</span>
        </div>
      ) : null}
    </div>
  );
}
