"use client";

import { useState, useEffect, useCallback } from "react";
import { KanbanBoard } from "@/components/kanban/kanban-board";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

interface CardData {
  id: string;
  order: number;
  summary: string | null;
  conversationId: string | null;
  conversation: {
    id: string;
    lastMessageAt: string | null;
    contact: {
      id: string;
      name: string;
      phone: string | null;
    };
    conversationLabels?: Array<{
      label: { id: string; title: string; color: string };
    }>;
    messages?: Array<{ content: string | null }>;
  } | null;
}

interface ColumnData {
  id: string;
  title: string;
  color: string;
  order: number;
  cards: CardData[];
}

export default function KanbanPage() {
  const [columns, setColumns] = useState<ColumnData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddColumn, setShowAddColumn] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState("");
  const [newColumnColor, setNewColumnColor] = useState("#6366f1");

  const fetchColumns = useCallback(async () => {
    try {
      const res = await fetch("/api/kanban/columns");
      if (res.ok) {
        setColumns(await res.json());
      }
    } catch (err) {
      console.error("Failed to fetch kanban columns", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchColumns();
  }, [fetchColumns]);

  async function handleMoveCard(cardId: string, columnId: string, order: number) {
    // Optimistic update
    setColumns((prev) => {
      const next = prev.map((col) => ({
        ...col,
        cards: col.cards.filter((c) => c.id !== cardId),
      }));

      let movedCard: CardData | undefined;
      for (const col of prev) {
        const found = col.cards.find((c) => c.id === cardId);
        if (found) {
          movedCard = found;
          break;
        }
      }

      if (movedCard) {
        const targetCol = next.find((c) => c.id === columnId);
        if (targetCol) {
          targetCol.cards.push({ ...movedCard, order });
        }
      }

      return next;
    });

    try {
      await fetch(`/api/kanban/cards/${cardId}/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ columnId, order }),
      });
    } catch (err) {
      console.error("Failed to move card", err);
      fetchColumns(); // Revert on error
    }
  }

  async function handleAddColumn() {
    if (!newColumnTitle.trim()) return;
    try {
      const res = await fetch("/api/kanban/columns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newColumnTitle.trim(),
          color: newColumnColor,
          order: columns.length,
        }),
      });
      if (res.ok) {
        setNewColumnTitle("");
        setNewColumnColor("#6366f1");
        setShowAddColumn(false);
        fetchColumns();
      }
    } catch (err) {
      console.error("Failed to add column", err);
    }
  }

  async function handleAddCard(columnId: string, conversationId: string) {
    try {
      const targetCol = columns.find((c) => c.id === columnId);
      const order = targetCol ? targetCol.cards.length : 0;

      const res = await fetch("/api/kanban/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ columnId, conversationId, order }),
      });
      if (res.ok) {
        fetchColumns();
      }
    } catch (err) {
      console.error("Failed to add card", err);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center flex-1 text-muted-foreground">
        Carregando...
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <h1 className="text-xl font-semibold">Kanban</h1>
        <Button size="sm" onClick={() => setShowAddColumn(true)}>
          Adicionar Coluna
        </Button>
      </div>

      {/* Board */}
      <div className="flex-1 overflow-hidden">
        <KanbanBoard
          columns={columns}
          onMoveCard={handleMoveCard}
          onAddColumn={() => setShowAddColumn(true)}
          onAddCard={handleAddCard}
        />
      </div>

      {/* Add column dialog */}
      <Dialog open={showAddColumn} onOpenChange={setShowAddColumn}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova Coluna</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-sm font-medium text-muted-foreground mb-1 block">
                Titulo
              </label>
              <Input
                placeholder="Ex: Em andamento"
                value={newColumnTitle}
                onChange={(e) => setNewColumnTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddColumn()}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground mb-1 block">
                Cor
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={newColumnColor}
                  onChange={(e) => setNewColumnColor(e.target.value)}
                  className="w-8 h-8 rounded cursor-pointer border-0"
                />
                <Input
                  value={newColumnColor}
                  onChange={(e) => setNewColumnColor(e.target.value)}
                  className="flex-1"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleAddColumn}>Criar Coluna</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
