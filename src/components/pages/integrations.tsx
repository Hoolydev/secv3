"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Eye, EyeOff, Save, Trash2 } from "lucide-react";
import type { AppSettings } from "@/types/settings";
import type { MaskedCredential } from "@/hooks/use-credentials";

interface Props {
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => Promise<boolean>;
  credentials: {
    credentials: MaskedCredential[];
    loading: boolean;
    saveCredential: (service: string, config: Record<string, string>) => Promise<boolean>;
    deleteCredential: (service: string) => Promise<boolean>;
  };
}

const SERVICES = [
  {
    id: "openai",
    name: "OpenAI",
    description: "Modelos de IA (GPT-4.1, Whisper, etc.)",
    fields: [{ key: "apiKey", label: "API Key", type: "password" }],
  },
  {
    id: "google",
    name: "Google",
    description: "Calendar, Drive, Gmail, Tasks",
    fields: [
      { key: "clientId", label: "Client ID", type: "text" },
      { key: "clientSecret", label: "Client Secret", type: "password" },
      { key: "refreshToken", label: "Refresh Token", type: "password" },
    ],
  },
  {
    id: "asaas",
    name: "Asaas",
    description: "Pagamentos PIX (Asaas)",
    fields: [{ key: "apiKey", label: "API Key", type: "password" }],
  },
  {
    id: "stripe",
    name: "Stripe",
    description: "Pagamentos internacionais (cartão, boleto)",
    fields: [{ key: "apiKey", label: "Secret Key", type: "password" }],
  },
  {
    id: "mercadoPago",
    name: "Mercado Pago",
    description: "Pagamentos PIX, cartão, boleto (Brasil)",
    fields: [{ key: "accessToken", label: "Access Token", type: "password" }],
  },
  {
    id: "elevenlabs",
    name: "ElevenLabs",
    description: "Text-to-Speech para respostas em áudio",
    fields: [{ key: "apiKey", label: "API Key", type: "password" }],
  },
  {
    id: "twilio",
    name: "Twilio",
    description: "Ligações telefônicas (opcional)",
    fields: [
      { key: "accountSid", label: "Account SID", type: "text" },
      { key: "authToken", label: "Auth Token", type: "password" },
    ],
  },
  {
    id: "retell",
    name: "Retell",
    description: "Agente de voz IA (opcional)",
    fields: [{ key: "apiKey", label: "API Key", type: "password" }],
  },
];

function ServiceCard({
  service,
  existingCredential,
  onSave,
  onDelete,
}: {
  service: (typeof SERVICES)[number];
  existingCredential?: MaskedCredential;
  onSave: (serviceId: string, config: Record<string, string>) => Promise<boolean>;
  onDelete: (serviceId: string) => Promise<boolean>;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [showValues, setShowValues] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const hasValues = Object.values(values).some((v) => v.trim());
    if (!hasValues) {
      toast.error("Preencha pelo menos um campo");
      return;
    }
    setSaving(true);
    const ok = await onSave(service.id, values);
    setSaving(false);
    if (ok) {
      toast.success(`${service.name} salvo com sucesso`);
      setValues({});
    } else {
      toast.error(`Erro ao salvar ${service.name}`);
    }
  };

  const handleDelete = async () => {
    const ok = await onDelete(service.id);
    if (ok) toast.success(`${service.name} removido`);
    else toast.error(`Erro ao remover ${service.name}`);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">{service.name}</CardTitle>
            <CardDescription>{service.description}</CardDescription>
          </div>
          {existingCredential ? (
            <Badge variant="secondary" className="bg-green-100 text-green-800">
              Configurado
            </Badge>
          ) : (
            <Badge variant="outline">Não configurado</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {service.fields.map((field) => (
          <div key={field.key} className="space-y-1.5">
            <Label htmlFor={`${service.id}-${field.key}`} className="text-sm">
              {field.label}
            </Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  id={`${service.id}-${field.key}`}
                  type={showValues[field.key] ? "text" : "password"}
                  placeholder={
                    existingCredential?.config[field.key] || `Digite o ${field.label}`
                  }
                  value={values[field.key] || ""}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                />
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() =>
                  setShowValues((prev) => ({
                    ...prev,
                    [field.key]: !prev[field.key],
                  }))
                }
              >
                {showValues[field.key] ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>
        ))}
        <div className="flex gap-2 pt-2">
          <Button onClick={handleSave} disabled={saving} size="sm">
            <Save className="w-4 h-4 mr-1" />
            {saving ? "Salvando..." : "Salvar"}
          </Button>
          {existingCredential && (
            <Button onClick={handleDelete} variant="destructive" size="sm">
              <Trash2 className="w-4 h-4 mr-1" />
              Remover
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function IntegrationsPage({ credentials }: Props) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Integrações</h2>
        <p className="text-muted-foreground">
          Configure as API keys e credenciais dos serviços externos.
        </p>
      </div>

      {/* Credential cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SERVICES.map((service) => (
          <ServiceCard
            key={service.id}
            service={service}
            existingCredential={credentials.credentials.find(
              (c) => c.service === service.id
            )}
            onSave={credentials.saveCredential}
            onDelete={credentials.deleteCredential}
          />
        ))}
      </div>
    </div>
  );
}
