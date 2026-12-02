"use client";

import { useState } from "react";
import { Copy, Send } from "lucide-react";
import { Modal, btnGhost, btnPrimary } from "@/components/admin/cms/ui";

export function ShareLeadDialog({ name, details, onClose }: {
  name: string;
  details: string;
  onClose: () => void;
}) {
  const [notice, setNotice] = useState("");
  return (
    <Modal open onClose={onClose} title={`Share lead · ${name}`}>
      <div className="space-y-4 p-5">
        <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-gray-50 p-3 font-sans text-sm text-gray-700">{details}</pre>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnPrimary} onClick={async () => {
            try {
              await navigator.clipboard.writeText(details);
              setNotice("Lead details copied.");
            } catch {
              setNotice("Copy from the preview above.");
            }
          }}>
            <Copy className="size-4" /> Copy details
          </button>
          <a className={btnGhost} href={`https://wa.me/?text=${encodeURIComponent(details)}`} target="_blank" rel="noreferrer">
            <Send className="size-4" /> Share via WhatsApp
          </a>
        </div>
        {notice && <p role="status" className="text-sm text-gray-600">{notice}</p>}
      </div>
    </Modal>
  );
}
