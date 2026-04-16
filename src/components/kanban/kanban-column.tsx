"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KanbanCard } from "./kanban-card";
import { Plus } from "lucide-react";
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

interface KanbanColumnProps {
  column: ColumnData;
  onDragStart: (cardId: string) => void;
  onDrop: (columnId: string) => void;
  onAddCard: (columnId: string, conversationId: string) => void;
}

export function KanbanColumn({
  column,
  onDragStart,
  onDrop,
  onAddCard,
}: KanbanColumnProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [conversationId, setConversationId] = useState("");

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setIsDragOver(true);
  }

  function handleDragLeave() {
    setIsDragOver(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
    onDrop(column.id);
  }

  function handleAddCard() {
    if (!conversationId.trim()) return;
    onAddCard(column.id, conversationId.trim());
    setConversationId("");
    setDialogOpen(false);
  }

  return (
    <div className="flex flex-col w-72 shrink-0">
      {/* Color bar */}
      <div
        className="h-1 rounded-t-lg"
        style={{ backgroundColor: column.color }}
      />

      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-muted/50 border-x border-t rounded-t-none">
        <div className="flex items-center gap-2">
          <h3 className="font-medium text-sm">{column.title}</h3>
          <span className="text-xs text-muted-foreground bg-muted rounded-full px-1.5 py-0.5">
            {column.cards.length}
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => setDialogOpen(true)}
          title="Adicionar card"
        >
          <Plus className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* Cards area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex-1 min-h-[200px] p-2 space-y-2 border rounded-b-lg bg-muted/20 transition-colors ${
          isDragOver ? "bg-primary/5 border-primary/30" : ""
        }`}
      >
        {column.cards.map((card) => (
          <KanbanCard key={card.id} card={card} onDragStart={onDragStart} />
        ))}
      </div>

      {/* Add card dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Card</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <label className="text-sm font-medium text-muted-foreground mb-1 block">
              ID da Conversa
            </label>
            <Input
              placeholder="ID da conversa existente"
              value={conversationId}
              onChange={(e) => setConversationId(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button onClick={handleAddCard}>Adicionar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
