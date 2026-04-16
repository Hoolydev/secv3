"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Save, Plus, X, Clock } from "lucide-react";
import type { AppSettings, CalendarAvailability, AvailabilitySlot } from "@/types/settings";

interface Props {
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => Promise<boolean>;
  loading: boolean;
}

const DAYS = [
  { key: "monday", label: "Segunda" },
  { key: "tuesday", label: "Terça" },
  { key: "wednesday", label: "Quarta" },
  { key: "thursday", label: "Quinta" },
  { key: "friday", label: "Sexta" },
  { key: "saturday", label: "Sábado" },
  { key: "sunday", label: "Domingo" },
];

function AvailabilityEditor({
  calendar,
  onChange,
  onRemove,
}: {
  calendar: CalendarAvailability;
  onChange: (cal: CalendarAvailability) => void;
  onRemove: () => void;
}) {
  const addSlot = (day: string) => {
    const slots = calendar.schedule[day] || [];
    onChange({
      ...calendar,
      schedule: {
        ...calendar.schedule,
        [day]: [...slots, { start: "08:00", end: "12:00" }],
      },
    });
  };

  const updateSlot = (day: string, index: number, field: keyof AvailabilitySlot, value: string) => {
    const slots = [...(calendar.schedule[day] || [])];
    slots[index] = { ...slots[index], [field]: value };
    onChange({
      ...calendar,
      schedule: { ...calendar.schedule, [day]: slots },
    });
  };

  const removeSlot = (day: string, index: number) => {
    const slots = (calendar.schedule[day] || []).filter((_, i) => i !== index);
    onChange({
      ...calendar,
      schedule: { ...calendar.schedule, [day]: slots },
    });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <Input
              value={calendar.name}
              onChange={(e) => onChange({ ...calendar, name: e.target.value })}
              placeholder="Nome da agenda"
              className="font-semibold text-base border-none p-0 h-auto focus-visible:ring-0"
            />
            <Input
              value={calendar.calendarId}
              onChange={(e) => onChange({ ...calendar, calendarId: e.target.value })}
              placeholder="ID do Google Calendar (email@gmail.com)"
              className="text-sm text-muted-foreground border-none p-0 h-auto focus-visible:ring-0"
            />
          </div>
          <Button variant="ghost" size="icon" onClick={onRemove}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {DAYS.map((day) => {
          const slots = calendar.schedule[day.key] || [];
          return (
            <div key={day.key} className="flex items-start gap-3">
              <span className="w-20 text-sm font-medium pt-2">{day.label}</span>
              <div className="flex-1 space-y-2">
                {slots.map((slot, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input
                      type="time"
                      value={slot.start}
                      onChange={(e) => updateSlot(day.key, i, "start", e.target.value)}
                      className="w-28"
                    />
                    <span className="text-muted-foreground">até</span>
                    <Input
                      type="time"
                      value={slot.end}
                      onChange={(e) => updateSlot(day.key, i, "end", e.target.value)}
                      className="w-28"
                    />
                    <Button variant="ghost" size="icon" onClick={() => removeSlot(day.key, i)}>
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => addSlot(day.key)}
                  className="text-xs"
                >
                  <Plus className="w-3 h-3 mr-1" />
                  Adicionar horário
                </Button>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function SchedulingPage({ settings, updateSettings, loading }: Props) {
  const [duration, setDuration] = useState(settings.appointmentDurationMinutes);
  const [calendars, setCalendars] = useState<CalendarAvailability[]>(settings.calendars);
  const [reminderHours, setReminderHours] = useState(settings.reminderCadenceHours.join(", "));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading) {
      setDuration(settings.appointmentDurationMinutes);
      setCalendars(settings.calendars);
      setReminderHours(settings.reminderCadenceHours.join(", "));
    }
  }, [loading, settings]);

  const addCalendar = () => {
    setCalendars([
      ...calendars,
      {
        calendarId: "",
        name: "Nova Agenda",
        schedule: {
          monday: [{ start: "08:00", end: "12:00" }, { start: "14:00", end: "18:00" }],
          tuesday: [{ start: "08:00", end: "12:00" }, { start: "14:00", end: "18:00" }],
          wednesday: [{ start: "08:00", end: "12:00" }, { start: "14:00", end: "18:00" }],
          thursday: [{ start: "08:00", end: "12:00" }, { start: "14:00", end: "18:00" }],
          friday: [{ start: "08:00", end: "12:00" }, { start: "14:00", end: "18:00" }],
        },
      },
    ]);
  };

  const handleSave = async () => {
    const cadence = reminderHours
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => !isNaN(n) && n > 0);

    setSaving(true);
    const ok = await updateSettings({
      appointmentDurationMinutes: duration,
      calendars,
      reminderCadenceHours: cadence,
    });
    setSaving(false);
    if (ok) toast.success("Configurações de agendamento salvas");
    else toast.error("Erro ao salvar");
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Agendamento</h2>
        <p className="text-muted-foreground">
          Configure calendários, disponibilidade e lembretes automáticos.
        </p>
      </div>

      {/* Configurações gerais */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configurações Gerais</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Duração da Consulta (minutos)</Label>
              <Input
                type="number"
                min={5}
                max={240}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Cadência de Lembretes (horas antes)</Label>
              <Input
                placeholder="24, 1"
                value={reminderHours}
                onChange={(e) => setReminderHours(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Separar por vírgula. Ex: 24, 1 = lembrete 24h e 1h antes.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Calendários */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold">Agendas</h3>
            <p className="text-sm text-muted-foreground">
              Configure os calendários do Google Calendar e seus horários de disponibilidade.
            </p>
          </div>
          <Button onClick={addCalendar} size="sm">
            <Plus className="w-4 h-4 mr-1" />
            Adicionar Agenda
          </Button>
        </div>

        {calendars.length === 0 && (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>Nenhuma agenda configurada.</p>
              <p className="text-sm">Clique em &quot;Adicionar Agenda&quot; para começar.</p>
            </CardContent>
          </Card>
        )}

        {calendars.map((cal, i) => (
          <AvailabilityEditor
            key={i}
            calendar={cal}
            onChange={(updated) => {
              const next = [...calendars];
              next[i] = updated;
              setCalendars(next);
            }}
            onRemove={() => setCalendars(calendars.filter((_, j) => j !== i))}
          />
        ))}
      </div>

      <Button onClick={handleSave} disabled={saving}>
        <Save className="w-4 h-4 mr-2" />
        {saving ? "Salvando..." : "Salvar Configurações de Agendamento"}
      </Button>
    </div>
  );
}
