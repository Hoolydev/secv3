"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Wifi, WifiOff, QrCode, Loader2 } from "lucide-react";

function InfoBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-xs bg-muted rounded-lg p-3 text-muted-foreground space-y-1 break-all">
      {children}
    </div>
  );
}

type ChannelType =
  | "WHATSAPP_BAILEYS"
  | "WHATSAPP_ZAPI"
  | "WHATSAPP_UAZAPI"
  | "WHATSAPP_META"
  | "INSTAGRAM"
  | "MESSENGER"
  | "API_GENERIC";

interface Inbox {
  id: string;
  name: string;
  channelType: ChannelType;
  config: Record<string, unknown>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const CHANNEL_LABELS: Record<ChannelType, string> = {
  WHATSAPP_BAILEYS: "WhatsApp Baileys",
  WHATSAPP_ZAPI: "WhatsApp Z-API",
  WHATSAPP_UAZAPI: "WhatsApp UazAPI",
  WHATSAPP_META: "WhatsApp Meta (Oficial)",
  INSTAGRAM: "Instagram",
  MESSENGER: "Messenger",
  API_GENERIC: "API Genérica",
};

const CHANNEL_COLORS: Record<ChannelType, string> = {
  WHATSAPP_BAILEYS: "bg-green-100 text-green-800",
  WHATSAPP_ZAPI: "bg-emerald-100 text-emerald-800",
  WHATSAPP_UAZAPI: "bg-teal-100 text-teal-800",
  WHATSAPP_META: "bg-lime-100 text-lime-800",
  INSTAGRAM: "bg-pink-100 text-pink-800",
  MESSENGER: "bg-blue-100 text-blue-800",
  API_GENERIC: "bg-gray-100 text-gray-800",
};

interface InboxFormData {
  name: string;
  channelType: ChannelType;
  config: Record<string, string>;
}

const EMPTY_FORM: InboxFormData = {
  name: "",
  channelType: "WHATSAPP_BAILEYS",
  config: {},
};

// QR Code modal for WhatsApp Baileys connection
function QrCodeModal({
  inbox,
  open,
  onOpenChange,
}: {
  inbox: Inbox;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "qr" | "connected" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const config = inbox.config as Record<string, string>;
  const apiUrl = config.apiUrl || "http://localhost:8080";
  const phone = config.phoneNumber || "";
  const apiKey = config.apiKey || "";

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) headers["x-api-key"] = apiKey;

  const checkStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/inboxes/${inbox.id}/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiUrl, phone, apiKey }),
      });
      const data = await res.json();

      if (data.status === "connected") {
        setStatus("connected");
        if (pollRef.current) clearInterval(pollRef.current);
        toast.success("WhatsApp conectado com sucesso!");
      } else if (data.qrCode) {
        setStatus("qr");
        setQrCode(data.qrCode);
      } else if (data.error) {
        setStatus("error");
        setErrorMsg(data.error);
        if (pollRef.current) clearInterval(pollRef.current);
      }
    } catch (e) {
      setStatus("error");
      setErrorMsg("Não foi possível conectar à Baileys API. Verifique se ela está rodando.");
      if (pollRef.current) clearInterval(pollRef.current);
    }
  }, [inbox.id, apiUrl, phone, apiKey]);

  useEffect(() => {
    if (!open) {
      if (pollRef.current) clearInterval(pollRef.current);
      setQrCode(null);
      setStatus("loading");
      setErrorMsg("");
      return;
    }

    checkStatus();
    pollRef.current = setInterval(checkStatus, 5000);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [open, checkStatus]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Conectar WhatsApp — {inbox.name}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-4">
          {status === "loading" && (
            <>
              <Loader2 className="w-12 h-12 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground text-center">
                Conectando à Baileys API...
              </p>
            </>
          )}

          {status === "qr" && qrCode && (
            <>
              <p className="text-sm text-muted-foreground text-center">
                Abra o WhatsApp no celular → Dispositivos conectados → Conectar dispositivo
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrCode}
                alt="QR Code WhatsApp"
                className="w-56 h-56 border rounded-lg"
              />
              <p className="text-xs text-muted-foreground">
                Aguardando leitura... (atualiza a cada 5s)
              </p>
            </>
          )}

          {status === "connected" && (
            <>
              <Wifi className="w-12 h-12 text-green-500" />
              <p className="text-sm font-medium text-green-700">
                WhatsApp conectado com sucesso!
              </p>
              <Button onClick={() => onOpenChange(false)}>Fechar</Button>
            </>
          )}

          {status === "error" && (
            <>
              <WifiOff className="w-12 h-12 text-destructive" />
              <p className="text-sm text-destructive text-center">{errorMsg}</p>
              <div className="text-xs text-muted-foreground text-center space-y-1 bg-muted p-3 rounded-lg w-full">
                <p className="font-medium">Para iniciar a Baileys API:</p>
                <code className="block">git clone https://github.com/fazer-ai/baileys-api</code>
                <code className="block">cd baileys-api && npm install && npm start</code>
              </div>
              <Button variant="outline" onClick={checkStatus}>
                Tentar novamente
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function InboxesPage() {
  const [inboxes, setInboxes] = useState<Inbox[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<InboxFormData>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [connectingInbox, setConnectingInbox] = useState<Inbox | null>(null);

  const fetchInboxes = useCallback(async () => {
    try {
      const res = await fetch("/api/inboxes");
      if (res.ok) {
        const data = await res.json();
        setInboxes(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInboxes();
  }, [fetchInboxes]);

  function openCreateDialog() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEditDialog(inbox: Inbox) {
    setEditingId(inbox.id);
    setForm({
      name: inbox.name,
      channelType: inbox.channelType,
      config: inbox.config as Record<string, string>,
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        channelType: form.channelType,
        config: form.config,
      };

      if (editingId) {
        await fetch(`/api/inboxes/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        toast.success("Canal atualizado");
      } else {
        await fetch("/api/inboxes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        toast.success("Canal criado");
      }

      setDialogOpen(false);
      await fetchInboxes();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Tem certeza que deseja excluir este canal?")) return;
    await fetch(`/api/inboxes/${id}`, { method: "DELETE" });
    toast.success("Canal excluído");
    await fetchInboxes();
  }

  function updateConfig(key: string, value: string) {
    setForm((prev) => ({
      ...prev,
      config: { ...prev.config, [key]: value },
    }));
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  function renderConfigFields() {
    switch (form.channelType) {
      case "WHATSAPP_BAILEYS":
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="apiUrl">URL da API Baileys</Label>
              <Input id="apiUrl" value={form.config.apiUrl || ""} onChange={(e) => updateConfig("apiUrl", e.target.value)} placeholder="http://localhost:3025" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Número do Telefone</Label>
              <Input id="phoneNumber" value={form.config.phoneNumber || ""} onChange={(e) => updateConfig("phoneNumber", e.target.value)} placeholder="5511999999999" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="apiKey">API Key (opcional)</Label>
              <Input id="apiKey" type="password" value={form.config.apiKey || ""} onChange={(e) => updateConfig("apiKey", e.target.value)} placeholder="Chave de acesso" />
            </div>
            <InfoBox>Webhook: <code>{origin}/api/webhook/baileys</code></InfoBox>
          </>
        );

      case "WHATSAPP_ZAPI":
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="instanceId">Instance ID</Label>
              <Input id="instanceId" value={form.config.instanceId || ""} onChange={(e) => updateConfig("instanceId", e.target.value)} placeholder="Ex: 3D661B..."  />
            </div>
            <div className="space-y-2">
              <Label htmlFor="token">Token</Label>
              <Input id="token" type="password" value={form.config.token || ""} onChange={(e) => updateConfig("token", e.target.value)} placeholder="Token da instância Z-API" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="clientToken">Security Token (opcional)</Label>
              <Input id="clientToken" type="password" value={form.config.clientToken || ""} onChange={(e) => updateConfig("clientToken", e.target.value)} placeholder="Client-Token para segurança" />
            </div>
            <InfoBox>Configure o webhook no painel Z-API: <code>{origin}/api/webhook/zapi?instanceId={form.config.instanceId || "SEU_ID"}</code></InfoBox>
          </>
        );

      case "WHATSAPP_UAZAPI":
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="instanceToken">Instance Token</Label>
              <Input id="instanceToken" type="password" value={form.config.instanceToken || ""} onChange={(e) => updateConfig("instanceToken", e.target.value)} placeholder="cd1ef56c-77a8-426b-9d0a-db002d3e3648" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="serverUrl">Server URL (opcional)</Label>
              <Input id="serverUrl" value={form.config.serverUrl || ""} onChange={(e) => updateConfig("serverUrl", e.target.value)} placeholder="https://free.uazapi.com" />
            </div>
            <InfoBox>
              Configure o webhook na instância UazAPI:<br />
              URL: <code>{origin}/api/webhook/uazapi</code><br />
              Eventos: <strong>messages</strong> | addUrlEvents: <strong>false</strong>
            </InfoBox>
          </>
        );

      case "WHATSAPP_META":
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="phoneNumberId">Phone Number ID</Label>
              <Input id="phoneNumberId" value={form.config.phoneNumberId || ""} onChange={(e) => updateConfig("phoneNumberId", e.target.value)} placeholder="ID do número no Meta" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="accessToken">Access Token</Label>
              <Input id="accessToken" type="password" value={form.config.accessToken || ""} onChange={(e) => updateConfig("accessToken", e.target.value)} placeholder="Token permanente do Meta" />
            </div>
            <InfoBox>Configure o webhook no Meta for Developers: <code>{origin}/api/webhook/meta</code></InfoBox>
          </>
        );

      case "INSTAGRAM":
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="pageId">Page ID</Label>
              <Input id="pageId" value={form.config.pageId || ""} onChange={(e) => updateConfig("pageId", e.target.value)} placeholder="ID da página do Instagram" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="accessToken">Access Token</Label>
              <Input id="accessToken" type="password" value={form.config.accessToken || ""} onChange={(e) => updateConfig("accessToken", e.target.value)} placeholder="Token de acesso" />
            </div>
            <InfoBox>Webhook: <code>{origin}/api/webhook/meta</code></InfoBox>
          </>
        );

      case "MESSENGER":
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="pageId">Page ID</Label>
              <Input id="pageId" value={form.config.pageId || ""} onChange={(e) => updateConfig("pageId", e.target.value)} placeholder="ID da página do Facebook" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="accessToken">Access Token</Label>
              <Input id="accessToken" type="password" value={form.config.accessToken || ""} onChange={(e) => updateConfig("accessToken", e.target.value)} placeholder="Token de acesso da página" />
            </div>
            <InfoBox>Webhook: <code>{origin}/api/webhook/meta</code></InfoBox>
          </>
        );

      case "API_GENERIC":
        return (
          <InfoBox>
            Webhook URL gerada: <code>{editingId ? `${origin}/api/webhook/generic/${editingId}` : "Será gerada ao salvar"}</code>
          </InfoBox>
        );

      default:
        return null;
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Canais de Atendimento</h1>
          <p className="text-muted-foreground">
            Gerencie os canais de comunicação conectados
          </p>
        </div>
        <Button onClick={openCreateDialog}>Adicionar Canal</Button>
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Editar Canal" : "Novo Canal"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Ex: WhatsApp Principal"
              />
            </div>
            <div className="space-y-2">
              <Label>Tipo de Canal</Label>
              <Select
                value={form.channelType}
                onValueChange={(val) =>
                  val && setForm((prev) => ({
                    ...prev,
                    channelType: val as ChannelType,
                    config: {},
                  }))
                }
                disabled={!!editingId}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="WHATSAPP_ZAPI">WhatsApp Z-API</SelectItem>
                  <SelectItem value="WHATSAPP_UAZAPI">WhatsApp UazAPI</SelectItem>
                  <SelectItem value="WHATSAPP_META">WhatsApp Meta (Oficial)</SelectItem>
                  <SelectItem value="WHATSAPP_BAILEYS">WhatsApp Baileys</SelectItem>
                  <SelectItem value="INSTAGRAM">Instagram</SelectItem>
                  <SelectItem value="MESSENGER">Messenger</SelectItem>
                  <SelectItem value="API_GENERIC">API Genérica</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {renderConfigFields()}
            <Button
              onClick={handleSave}
              disabled={saving || !form.name.trim()}
              className="w-full"
            >
              {saving ? "Salvando..." : editingId ? "Atualizar" : "Criar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* QR Code Connect Modal */}
      {connectingInbox && (
        <QrCodeModal
          inbox={connectingInbox}
          open={!!connectingInbox}
          onOpenChange={(open) => {
            if (!open) setConnectingInbox(null);
          }}
        />
      )}

      {inboxes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">
              Nenhum canal configurado. Clique em &quot;Adicionar Canal&quot; para começar.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {inboxes.map((inbox) => (
            <Card key={inbox.id}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-base font-medium">
                  {inbox.name}
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="secondary"
                    className={CHANNEL_COLORS[inbox.channelType]}
                  >
                    {CHANNEL_LABELS[inbox.channelType]}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2 pt-2">
                  {inbox.channelType === "WHATSAPP_BAILEYS" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 text-green-700 border-green-300 hover:bg-green-50"
                      onClick={() => setConnectingInbox(inbox)}
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      Conectar
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditDialog(inbox)}
                  >
                    Editar
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => handleDelete(inbox.id)}
                  >
                    Excluir
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
