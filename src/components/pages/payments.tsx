"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Save } from "lucide-react";
import type { AppSettings } from "@/types/settings";

interface Props {
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => Promise<boolean>;
  loading: boolean;
}

export function PaymentsPage({ settings, updateSettings, loading }: Props) {
  const [amount, setAmount] = useState(settings.paymentAmount);
  const [environment, setEnvironment] = useState<"sandbox" | "production">(
    settings.asaasEnvironment
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading) {
      setAmount(settings.paymentAmount);
      setEnvironment(settings.asaasEnvironment);
    }
  }, [loading, settings]);

  const handleSave = async () => {
    setSaving(true);
    const ok = await updateSettings({
      paymentAmount: amount,
      asaasEnvironment: environment,
    });
    setSaving(false);
    if (ok) toast.success("Configurações de pagamento salvas");
    else toast.error("Erro ao salvar");
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Pagamentos</h2>
        <p className="text-muted-foreground">
          Configure a integração com o Asaas para cobranças PIX.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configuração Asaas</CardTitle>
          <CardDescription>
            O sistema cria clientes e cobranças PIX automaticamente via API do Asaas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Valor da Cobrança (R$)</Label>
              <Input
                type="number"
                min={1}
                step={0.01}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
              />
              <p className="text-xs text-muted-foreground">
                Valor padrão para cobranças criadas automaticamente.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Ambiente</Label>
              <Select value={environment} onValueChange={(v) => v && setEnvironment(v as "sandbox" | "production")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sandbox">Sandbox (testes)</SelectItem>
                  <SelectItem value="production">Produção</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Use Sandbox para testes. Mude para Produção quando estiver pronto.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Como Funciona</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
            <li>O paciente solicita uma cobrança via conversa no WhatsApp</li>
            <li>A IA coleta CPF, nome e dados necessários</li>
            <li>O sistema verifica se já existe um cliente no Asaas</li>
            <li>Se não existir, cria o cliente automaticamente</li>
            <li>Gera uma cobrança PIX com o valor configurado</li>
            <li>Envia o link de pagamento para o paciente</li>
            <li>Os IDs são salvos nos atributos do contato no Chatwoot</li>
          </ol>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={saving}>
        <Save className="w-4 h-4 mr-2" />
        {saving ? "Salvando..." : "Salvar Configurações de Pagamento"}
      </Button>
    </div>
  );
}
