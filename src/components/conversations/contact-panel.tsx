"use client";

import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { Contact } from "@/generated/prisma/client";

interface ContactPanelProps {
  contact: Contact;
  onToggle?: () => void;
}

export function ContactPanel({ contact, onToggle }: ContactPanelProps) {
  const initial = contact.name.charAt(0).toUpperCase();
  const customAttributes =
    (contact.customAttributes as Record<string, unknown>) || {};

  return (
    <div className="flex flex-col h-full">
      {/* Header with close */}
      <div className="flex items-center justify-between p-3 border-b">
        <span className="text-sm font-semibold">Contato</span>
        {onToggle && (
          <button
            onClick={onToggle}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Fechar
          </button>
        )}
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* Avatar */}
        <div className="flex flex-col items-center gap-2">
          <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center text-2xl font-semibold">
            {initial}
          </div>
          <h3 className="font-semibold text-sm">{contact.name}</h3>
        </div>

        <Separator />

        {/* Contact details */}
        <div className="space-y-3">
          <div>
            <label className="text-xs text-muted-foreground">Telefone</label>
            <p className="text-sm">{contact.phone || "-"}</p>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Email</label>
            <p className="text-sm">{contact.email || "-"}</p>
          </div>
        </div>

        {/* Custom attributes */}
        {Object.keys(customAttributes).length > 0 && (
          <>
            <Separator />
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground mb-2">
                Atributos
              </h4>
              <div className="space-y-2">
                {Object.entries(customAttributes).map(([key, val]) => (
                  <div key={key}>
                    <label className="text-xs text-muted-foreground">
                      {key}
                    </label>
                    <p className="text-sm">{String(val)}</p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        <Separator />

        {/* Link to see all conversations */}
        <a
          href={`/conversations?contactId=${contact.id}`}
          className="text-xs text-primary hover:underline"
        >
          Ver conversas
        </a>
      </div>
    </div>
  );
}
