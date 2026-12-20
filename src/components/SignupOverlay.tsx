"use client";

import { useState, useEffect, useRef, useCallback, FormEvent } from "react";
import emailjs from "@emailjs/browser";
import { track } from "@/lib/track";

const STORAGE_KEY = "bhtcc-overlay-shown";
const DELAY_MS = 20_000;
const SCROLL_TRIGGER = 0.5; // fraction of page depth
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function SignupOverlay() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  // Show once per session: after 20s, or at 50% scroll depth from a real user scroll.
  useEffect(() => {
    emailjs.init("6_5SKm0FMIMHssYmY");
    if (sessionStorage.getItem(STORAGE_KEY)) return;

    let userHasScrolled = false;

    const show = () => {
      if (sessionStorage.getItem(STORAGE_KEY)) return;
      sessionStorage.setItem(STORAGE_KEY, "1");
      previouslyFocusedRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(true);
    };

    const markUserScroll = () => {
      userHasScrolled = true;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) {
        userHasScrolled = true;
      }
    };

    const timer = setTimeout(show, DELAY_MS);
    const onScroll = () => {
      if (!userHasScrolled) return;
      const depth = (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight;
      if (depth >= SCROLL_TRIGGER) show();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", markUserScroll, { passive: true });
    window.addEventListener("touchmove", markUserScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", markUserScroll);
      window.removeEventListener("touchmove", markUserScroll);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // Lock body scroll only while the modal is open.
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const close = useCallback(() => {
    setOpen(false);
    const previous = previouslyFocusedRef.current;
    requestAnimationFrame(() => {
      if (previous && document.contains(previous)) {
        previous.focus();
      }
    });
  }, []);

  useEffect(() => {
    if (!open) return;

    const dialog = dialogRef.current;
    if (!dialog) return;

    const focusable = () =>
      Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => !el.hasAttribute("disabled") && el.tabIndex !== -1 && el.offsetParent !== null
      );

    const initial = dialog.querySelector<HTMLElement>("#overlay-name") ?? focusable()[0];
    initial?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab") return;

      const items = focusable();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, status, close]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus("sending");
    try {
      await emailjs.send("service_xr4axrj", "template_srtlrdl", {
        form_id: "overlay-signup",
        from_name: name,
        from_email: email,
        interest: "Event invitations",
        message: "Form: overlay-signup",
      });
      setStatus("success");
      track("sign_up", { form_id: "overlay-signup" });
    } catch (err) {
      console.error("EmailJS error:", err);
      setStatus("error");
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
      {/* Backdrop */}
      <button
        className="absolute inset-0 bg-black/50 cursor-default"
        onClick={close}
        aria-label="Close"
        tabIndex={-1}
      />

      {/* Modal */}
      <div
        ref={dialogRef}
        className="relative bg-white rounded-3xl shadow-2xl max-w-md w-full p-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="overlay-title"
      >
        <button
          onClick={close}
          aria-label="Close"
          className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-gray-600 hover:text-gray-800 hover:bg-gray-100 transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          </svg>
        </button>

        {status === "success" ? (
          <div className="text-center py-6">
            <h3 id="overlay-title" className="text-xl font-extrabold mb-2" style={{ color: "#4D7084" }}>
              You&apos;re on the list
            </h3>
            <p className="text-gray-600 text-sm">We&apos;ll send you an invitation to our next event.</p>
            <button
              onClick={close}
              className="mt-6 inline-flex items-center px-7 py-2.5 rounded-full text-sm font-semibold text-white"
              style={{ backgroundColor: "#4D7084" }}
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs font-semibold uppercase tracking-widest mb-2 gold-label">
              Bhutan · Thailand
            </p>
            <h3 id="overlay-title" className="text-2xl font-extrabold mb-2" style={{ color: "#4D7084" }}>
              Get invited to our next event
            </h3>
            <p className="text-gray-600 text-sm mb-6">
              Curated gatherings in Bangkok and Thimphu. Leave your details and we&apos;ll save you a seat.
            </p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input type="hidden" name="form_id" value="overlay-signup" />
              <div>
                <label htmlFor="overlay-name" className="sr-only">
                  Name
                </label>
                <input
                  id="overlay-name"
                  name="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoComplete="name"
                  placeholder="Your name"
                  className="form-field"
                />
              </div>
              <div>
                <label htmlFor="overlay-email" className="sr-only">
                  Email
                </label>
                <input
                  id="overlay-email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="you@company.com"
                  className="form-field"
                />
              </div>
              <button
                type="submit"
                disabled={status === "sending"}
                className="gold-button w-full py-3 rounded-full font-semibold transition-all duration-200 hover:brightness-110 disabled:opacity-50"
              >
                {status === "sending" ? "Sending..." : "Get Invited"}
              </button>
              {status === "error" && (
                <p className="text-red-600 text-xs">
                  Something went wrong. Please email{" "}
                  <a href="mailto:contact@bhutanthailandchamber.org" className="underline">
                    contact@bhutanthailandchamber.org
                  </a>
                </p>
              )}
            </form>
          </>
        )}
      </div>
    </div>
  );
}
