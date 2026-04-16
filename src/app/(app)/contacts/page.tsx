"use client";

import { useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ContactDetail } from "@/components/contacts/contact-detail";
import { Search, Plus, X } from "lucide-react";

interface ContactLabel {
  contactId: string;
  labelId: string;
  label: {
    id: string;
    title: string;
    color: string;
  };
}

interface Contact {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  customAttributes: Record<string, string>;
  updatedAt: string;
  contactLabels: ContactLabel[];
  _count?: { conversations: number };
}

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [search, setSearch] = useState("");
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchContacts = useCallback(async () => {
    try {
      const params = search ? `?search=${encodeURIComponent(search)}` : "";
      const res = await fetch(`/api/contacts${params}`);
      if (res.ok) {
        setContacts(await res.json());
      }
    } catch (err) {
      console.error("Failed to fetch contacts", err);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    setLoading(true);
    const timeout = setTimeout(fetchContacts, 300);
    return () => clearTimeout(timeout);
  }, [fetchContacts]);

  async function handleCreate() {
    if (!newName.trim()) return;
    try {
      const res = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          phone: newPhone.trim() || null,
          email: newEmail.trim() || null,
        }),
      });
      if (res.ok) {
        setNewName("");
        setNewPhone("");
        setNewEmail("");
        setShowNewForm(false);
        fetchContacts();
      }
    } catch (err) {
      console.error("Failed to create contact", err);
    }
  }

  async function handleSave(data: {
    name: string;
    phone: string;
    email: string;
    customAttributes: Record<string, string>;
  }) {
    if (!selectedContact) return;
    try {
      const res = await fetch(`/api/contacts/${selectedContact.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        setSelectedContact(null);
        fetchContacts();
      }
    } catch (err) {
      console.error("Failed to update contact", err);
    }
  }

  async function handleSelectContact(contact: Contact) {
    // Fetch full detail with conversation count
    try {
      const res = await fetch(`/api/contacts/${contact.id}`);
      if (res.ok) {
        setSelectedContact(await res.json());
      }
    } catch {
      setSelectedContact(contact);
    }
  }

  function timeAgo(dateStr: string): string {
    const diff = Date.now() - new Date(dateStr).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "agora";
    if (minutes < 60) return `${minutes}m atras`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h atras`;
    const days = Math.floor(hours / 24);
    return `${days}d atras`;
  }

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold">Contatos</h1>
            <Button size="sm" onClick={() => setShowNewForm(!showNewForm)}>
              {showNewForm ? (
                <X className="w-4 h-4 mr-1" />
              ) : (
                <Plus className="w-4 h-4 mr-1" />
              )}
              {showNewForm ? "Cancelar" : "Novo Contato"}
            </Button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome, telefone ou email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>

          {/* Inline new contact form */}
          {showNewForm && (
            <div className="flex items-end gap-2 p-3 border rounded-lg bg-muted/30">
              <div className="flex-1">
                <label className="text-xs font-medium text-muted-foreground">Nome *</label>
                <Input
                  placeholder="Nome do contato"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <div className="flex-1">
                <label className="text-xs font-medium text-muted-foreground">Telefone</label>
                <Input
                  placeholder="Telefone"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                />
              </div>
              <div className="flex-1">
                <label className="text-xs font-medium text-muted-foreground">Email</label>
                <Input
                  placeholder="Email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                />
              </div>
              <Button onClick={handleCreate}>Criar</Button>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex items-center justify-center h-32 text-muted-foreground">
              Carregando...
            </div>
          ) : contacts.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-muted-foreground">
              Nenhum contato encontrado
            </div>
          ) : (
            <table className="w-full">
              <thead className="sticky top-0 bg-background border-b">
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2 font-medium">Nome</th>
                  <th className="px-4 py-2 font-medium">Telefone</th>
                  <th className="px-4 py-2 font-medium">Email</th>
                  <th className="px-4 py-2 font-medium">Labels</th>
                  <th className="px-4 py-2 font-medium">Ultima conversa</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((contact) => (
                  <tr
                    key={contact.id}
                    onClick={() => handleSelectContact(contact)}
                    className="border-b hover:bg-muted/50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-2.5 text-sm font-medium">
                      {contact.name}
                    </td>
                    <td className="px-4 py-2.5 text-sm text-muted-foreground">
                      {contact.phone || "-"}
                    </td>
                    <td className="px-4 py-2.5 text-sm text-muted-foreground">
                      {contact.email || "-"}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {contact.contactLabels.map((cl) => (
                          <Badge
                            key={cl.labelId}
                            variant="secondary"
                            className="text-[10px]"
                            style={{
                              backgroundColor: cl.label.color + "20",
                              color: cl.label.color,
                            }}
                          >
                            {cl.label.title}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">
                      {timeAgo(contact.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Right sidebar - Contact detail */}
      {selectedContact && (
        <div className="w-80 border-l bg-background shrink-0 overflow-hidden">
          <ContactDetail
            contact={selectedContact}
            onSave={handleSave}
            onClose={() => setSelectedContact(null)}
          />
        </div>
      )}
    </div>
  );
}
