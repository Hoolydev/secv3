"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, Save, Trash2 } from "lucide-react";

interface ContactLabel {
  contactId: string;
  labelId: string;
  label: {
    id: string;
    title: string;
    color: string;
  };
}

interface ContactData {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  customAttributes: Record<string, string>;
  contactLabels: ContactLabel[];
  _count?: { conversations: number };
}

interface ContactDetailProps {
  contact: ContactData;
  onSave: (data: {
    name: string;
    phone: string;
    email: string;
    customAttributes: Record<string, string>;
  }) => void;
  onClose: () => void;
}

export function ContactDetail({ contact, onSave, onClose }: ContactDetailProps) {
  const [name, setName] = useState(contact.name);
  const [phone, setPhone] = useState(contact.phone || "");
  const [email, setEmail] = useState(contact.email || "");
  const [customAttributes, setCustomAttributes] = useState<Record<string, string>>(
    (contact.customAttributes as Record<string, string>) || {}
  );
  const [newAttrKey, setNewAttrKey] = useState("");
  const [newAttrValue, setNewAttrValue] = useState("");

  function handleSave() {
    onSave({ name, phone, email, customAttributes });
  }

  function handleAddAttribute() {
    if (!newAttrKey.trim()) return;
    setCustomAttributes((prev) => ({ ...prev, [newAttrKey.trim()]: newAttrValue }));
    setNewAttrKey("");
    setNewAttrValue("");
  }

  function handleRemoveAttribute(key: string) {
    setCustomAttributes((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <h2 className="text-lg font-semibold">Detalhes do Contato</h2>
        <Button variant="ghost" size="icon-sm" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Basic fields */}
        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium text-muted-foreground">Nome</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium text-muted-foreground">Telefone</label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium text-muted-foreground">Email</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        {/* Conversation count */}
        {contact._count && (
          <div className="text-sm text-muted-foreground">
            {contact._count.conversations} conversa(s)
          </div>
        )}

        {/* Labels */}
        {contact.contactLabels.length > 0 && (
          <div>
            <label className="text-sm font-medium text-muted-foreground mb-2 block">
              Labels
            </label>
            <div className="flex flex-wrap gap-1.5">
              {contact.contactLabels.map((cl) => (
                <Badge
                  key={cl.labelId}
                  variant="secondary"
                  className="text-xs"
                  style={{ backgroundColor: cl.label.color + "20", color: cl.label.color }}
                >
                  {cl.label.title}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Custom attributes */}
        <div>
          <label className="text-sm font-medium text-muted-foreground mb-2 block">
            Atributos personalizados
          </label>
          <div className="space-y-2">
            {Object.entries(customAttributes).map(([key, value]) => (
              <div key={key} className="flex items-center gap-2">
                <span className="text-sm font-medium min-w-[80px]">{key}</span>
                <Input
                  value={value}
                  onChange={(e) =>
                    setCustomAttributes((prev) => ({
                      ...prev,
                      [key]: e.target.value,
                    }))
                  }
                  className="flex-1"
                />
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => handleRemoveAttribute(key)}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            ))}

            {/* Add new attribute */}
            <div className="flex items-center gap-2 pt-1">
              <Input
                placeholder="Chave"
                value={newAttrKey}
                onChange={(e) => setNewAttrKey(e.target.value)}
                className="flex-1"
              />
              <Input
                placeholder="Valor"
                value={newAttrValue}
                onChange={(e) => setNewAttrValue(e.target.value)}
                className="flex-1"
              />
              <Button variant="outline" size="sm" onClick={handleAddAttribute}>
                +
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="p-4 border-t">
        <Button onClick={handleSave} className="w-full">
          <Save className="w-4 h-4 mr-1.5" />
          Salvar
        </Button>
      </div>
    </div>
  );
}
