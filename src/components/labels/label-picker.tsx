"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronDown, Check, Plus } from "lucide-react";

interface LabelData {
  id: string;
  title: string;
  color: string;
}

interface LabelPickerProps {
  selectedLabelIds: string[];
  onChange: (ids: string[]) => void;
}

export function LabelPicker({ selectedLabelIds, onChange }: LabelPickerProps) {
  const [labels, setLabels] = useState<LabelData[]>([]);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/labels")
      .then((r) => r.json())
      .then(setLabels)
      .catch(console.error);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setCreating(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function toggleLabel(id: string) {
    const next = selectedLabelIds.includes(id)
      ? selectedLabelIds.filter((lid) => lid !== id)
      : [...selectedLabelIds, id];
    onChange(next);
  }

  async function handleCreate() {
    if (!newTitle.trim()) return;
    try {
      const res = await fetch("/api/labels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim() }),
      });
      if (!res.ok) return;
      const label: LabelData = await res.json();
      setLabels((prev) => [...prev, label]);
      onChange([...selectedLabelIds, label.id]);
      setNewTitle("");
      setCreating(false);
    } catch (err) {
      console.error("Failed to create label", err);
    }
  }

  const selectedLabels = labels.filter((l) => selectedLabelIds.includes(l.id));

  return (
    <div className="relative" ref={ref}>
      {/* Trigger */}
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(!open)}
        className="justify-between min-w-[120px]"
      >
        <span className="truncate">
          {selectedLabels.length > 0
            ? selectedLabels.map((l) => l.title).join(", ")
            : "Labels"}
        </span>
        <ChevronDown className="w-3.5 h-3.5 ml-1 shrink-0" />
      </Button>

      {/* Dropdown */}
      {open && (
        <div className="absolute z-50 mt-1 w-56 rounded-lg border bg-popover shadow-md">
          <div className="p-1 max-h-48 overflow-y-auto">
            {labels.map((label) => {
              const isSelected = selectedLabelIds.includes(label.id);
              return (
                <button
                  key={label.id}
                  onClick={() => toggleLabel(label.id)}
                  className="flex items-center gap-2 w-full px-2 py-1.5 text-sm rounded-md hover:bg-muted transition-colors"
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: label.color }}
                  />
                  <span className="flex-1 text-left truncate">{label.title}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-primary" />}
                </button>
              );
            })}

            {labels.length === 0 && (
              <div className="px-2 py-3 text-sm text-muted-foreground text-center">
                Nenhuma label encontrada
              </div>
            )}
          </div>

          {/* Create new */}
          <div className="border-t p-1">
            {creating ? (
              <div className="flex items-center gap-1 p-1">
                <Input
                  placeholder="Nome da label"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                  autoFocus
                  className="h-7 text-sm"
                />
                <Button size="xs" onClick={handleCreate}>
                  OK
                </Button>
              </div>
            ) : (
              <button
                onClick={() => setCreating(true)}
                className="flex items-center gap-2 w-full px-2 py-1.5 text-sm rounded-md hover:bg-muted transition-colors text-muted-foreground"
              >
                <Plus className="w-3.5 h-3.5" />
                Criar nova
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
