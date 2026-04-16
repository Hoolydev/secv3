"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Save, Plus, X } from "lucide-react";
import type { AppSettings } from "@/types/settings";

interface Props {
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => Promise<boolean>;
  loading: boolean;
}

export function AttendancePage({ settings, updateSettings, loading }: Props) {
  const [alertIds, setAlertIds] = useState<string[]>(settings.alertConversationIds);
  const [newAlertId, setNewAlertId] = useState("");
  const [typingSpeed, setTypingSpeed] = useState(settings.typingSpeedWpm);
  const [maxFollowups, setMaxFollowups] = useState(settings.maxFollowups);
  const [followupDelay, setFollowupDelay] = useState(settings.followupDelayHours);
  const [followupInterval, setFollowupInterval] = useState(settings.followupCheckIntervalMinutes);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading) {
      setAlertIds(settings.alertConversationIds);
      setTypingSpeed(settings.typingSpeedWpm);
      setMaxFollowups(settings.maxFollowups);
      setFollowupDelay(settings.followupDelayHours);
      setFollowupInterval(settings.followupCheckIntervalMinutes);
    }
  }, [loading, settings]);

  const addAlertId = () => {
    if (newAlertId.trim() && !alertIds.includes(newAlertId.trim())) {
      setAlertIds([...alertIds, newAlertId.trim()]);
      setNewAlertId("");
    }
  };

  const removeAlertId = (id: string) => {
    setAlertIds(alertIds.filter((a) => a !== id));
  };

  const handleSave = async () => {
    setSaving(true);
    const ok = await updateSettings({
      alertConversationIds: alertIds,
      typingSpeedWpm: typingSpeed,
      maxFollowups,
      followupDelayHours: followupDelay,
      followupCheckIntervalMinutes: followupInterval,
    });
    setSaving(false);
    if (ok) toast.success("Configurações de atendimento salvas");
    else toast.error("Erro ao salvar");
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Atendimento</h2>
        <p className="text-muted-foreground">
          Configure escalação humana, simulação de digitação e recuperação de leads.
        </p>
      </div>

      {/* Escalação Humana */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Escalação Humana</CardTitle>
          <CardDescription>
            Quando o agente precisa escalar para um humano, ele desativa a IA e envia um alerta
            para as conversas configuradas abaixo.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>IDs das Conversas de Alerta</Label>
            <div className="flex gap-2">
              <Input
                placeholder="ID da conversa no Chatwoot"
                value={newAlertId}
                onChange={(e) => setNewAlertId(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addAlertId()}
              />
              <Button onClick={addAlertId} size="sm">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {alertIds.map((id) => (
                <Badge key={id} variant="secondary" className="gap-1">
                  {id}
                  <button onClick={() => removeAlertId(id)}>
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              O alerta será enviado para todas as conversas listadas (multi-alerta).
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Simulação de Digitação */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Simulação de Digitação</CardTitle>
          <CardDescription>
            As respostas são quebradas em múltiplas mensagens com delay simulando digitação humana.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label>Velocidade de Digitação (palavras por minuto)</Label>
            <Input
              type="number"
              min={50}
              max={500}
              value={typingSpeed}
              onChange={(e) => setTypingSpeed(Number(e.target.value))}
            />
            <p className="text-xs text-muted-foreground">
              Padrão: 150 wpm. Valores menores = resposta mais lenta e natural.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Recuperação de Leads */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recuperação de Leads</CardTitle>
          <CardDescription>
            O sistema envia follow-ups automáticos para leads que não responderam.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Tempo sem resposta (horas)</Label>
              <Input
                type="number"
                min={1}
                max={168}
                value={followupDelay}
                onChange={(e) => setFollowupDelay(Number(e.target.value))}
              />
              <p className="text-xs text-muted-foreground">
                Após quantas horas sem resposta enviar follow-up.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Máx. follow-ups</Label>
              <Input
                type="number"
                min={1}
                max={10}
                value={maxFollowups}
                onChange={(e) => setMaxFollowups(Number(e.target.value))}
              />
              <p className="text-xs text-muted-foreground">
                Após esse número, para de enviar.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Intervalo de verificação (min)</Label>
              <Input
                type="number"
                min={1}
                max={60}
                value={followupInterval}
                onChange={(e) => setFollowupInterval(Number(e.target.value))}
              />
              <p className="text-xs text-muted-foreground">
                Frequência que o cron verifica leads pendentes.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={saving}>
        <Save className="w-4 h-4 mr-2" />
        {saving ? "Salvando..." : "Salvar Configurações de Atendimento"}
      </Button>
    </div>
  );
}
