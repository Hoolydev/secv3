"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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

const MODELS = [
  "gpt-4.1",
  "gpt-4.1-mini",
  "gpt-4.1-nano",
  "gpt-4o",
  "gpt-4o-mini",
  "gpt-4-turbo",
  "gpt-3.5-turbo",
];

export function AISettingsPage({ settings, updateSettings, loading }: Props) {
  const [mainModel, setMainModel] = useState(settings.mainModel);
  const [auxiliaryModel, setAuxiliaryModel] = useState(settings.auxiliaryModel);
  const [memoryContextWindow, setMemoryContextWindow] = useState(settings.memoryContextWindow);
  const [systemPrompt, setSystemPrompt] = useState(settings.systemPrompt);
  const [audioEnabled, setAudioEnabled] = useState(settings.audioResponseEnabled);
  const [voiceId, setVoiceId] = useState(settings.elevenLabsVoiceId);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading) {
      setMainModel(settings.mainModel);
      setAuxiliaryModel(settings.auxiliaryModel);
      setMemoryContextWindow(settings.memoryContextWindow);
      setSystemPrompt(settings.systemPrompt);
      setAudioEnabled(settings.audioResponseEnabled);
      setVoiceId(settings.elevenLabsVoiceId);
    }
  }, [loading, settings]);

  const handleSave = async () => {
    setSaving(true);
    const ok = await updateSettings({
      mainModel,
      auxiliaryModel,
      memoryContextWindow,
      systemPrompt,
      audioResponseEnabled: audioEnabled,
      elevenLabsVoiceId: voiceId,
    });
    setSaving(false);
    if (ok) toast.success("Configurações de IA salvas");
    else toast.error("Erro ao salvar");
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Inteligência Artificial</h2>
        <p className="text-muted-foreground">
          Configure os modelos, prompts e comportamento do agente IA.
        </p>
      </div>

      {/* Modelos */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Modelos</CardTitle>
          <CardDescription>
            Modelo principal processa mensagens. Modelo auxiliar é usado para tarefas menores
            (quebrar mensagens, lembretes, formatação).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Modelo Principal</Label>
              <Select value={mainModel} onValueChange={(v) => v && setMainModel(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODELS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Modelo Auxiliar</Label>
              <Select value={auxiliaryModel} onValueChange={(v) => v && setAuxiliaryModel(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODELS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Janela de Contexto (mensagens)</Label>
            <Input
              type="number"
              min={5}
              max={200}
              value={memoryContextWindow}
              onChange={(e) => setMemoryContextWindow(Number(e.target.value))}
            />
            <p className="text-xs text-muted-foreground">
              Quantidade de mensagens anteriores que o agente lembra. Mais mensagens = mais
              contexto, mas maior custo.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Prompt do Sistema */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Prompt do Sistema</CardTitle>
          <CardDescription>
            Instruções que definem a personalidade e comportamento da secretária virtual.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            rows={15}
            placeholder="Você é Maria, secretária virtual da Clínica Moreira..."
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            className="font-mono text-sm"
          />
          <p className="text-xs text-muted-foreground mt-2">
            Variáveis disponíveis: {"{nome}"}, {"{telefone}"}, {"{data_atual}"}, {"{hora_atual}"}
          </p>
        </CardContent>
      </Card>

      {/* Áudio */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Respostas em Áudio</CardTitle>
          <CardDescription>
            Usa ElevenLabs para converter respostas em áudio (requer credencial configurada).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label>Habilitar respostas em áudio</Label>
            <Switch checked={audioEnabled} onCheckedChange={setAudioEnabled} />
          </div>
          {audioEnabled && (
            <div className="space-y-2">
              <Label>Voice ID (ElevenLabs)</Label>
              <Input
                placeholder="ID da voz no ElevenLabs"
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={saving}>
        <Save className="w-4 h-4 mr-2" />
        {saving ? "Salvando..." : "Salvar Configurações de IA"}
      </Button>
    </div>
  );
}
