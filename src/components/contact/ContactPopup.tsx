"use client";

import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { ContactForm } from "./ContactForm";
import type { ContactContent } from "@/content/contact";

// Client-side navigation can remount the popup. A full reload resets this flag.
let shownOnThisLoad = false;

export function ContactPopup({ form, settings }: {
  form: ContactContent["form"];
  settings: ContactContent["popup"];
}) {
  const [open, setOpen] = useState(false);
  const delay = Number.isFinite(settings.delaySeconds) ? Math.max(0, settings.delaySeconds) : 1.5;

  useEffect(() => {
    if (!settings.enabled || shownOnThisLoad) return;

    const timer = window.setTimeout(() => {
      shownOnThisLoad = true;
      setOpen(true);
    }, delay * 1000);
    return () => window.clearTimeout(timer);
  }, [settings.enabled, delay]);

  return (
    <Dialog.Root open={settings.enabled && open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[100] bg-d2c-navy/70" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[101] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
          <Dialog.Title className="mb-5 pr-10 font-sora text-xl font-bold text-d2c-navy sm:text-2xl">
            {form.heading}
          </Dialog.Title>
          <Dialog.Description className="sr-only">Contact Direct2Campus for admission guidance.</Dialog.Description>
          <Dialog.Close autoFocus className="absolute right-4 top-4 grid size-10 place-items-center rounded-full text-d2c-navy hover:bg-gray-100" aria-label="Close contact form">
            <X className="size-5" />
          </Dialog.Close>
          <ContactForm form={form} compact />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
