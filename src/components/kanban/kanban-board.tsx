"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { KanbanColumn } from "./kanban-column";
import { Plus } from "lucide-react";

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

interface KanbanBoardProps {
  columns: ColumnData[];
  onMoveCard: (cardId: string, columnId: string, order: number) => void;
  onAddColumn: () => void;
  onAddCard: (columnId: string, conversationId: string) => void;
}

export function KanbanBoard({
  columns,
  onMoveCard,
  onAddColumn,
  onAddCard,
}: KanbanBoardProps) {
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);

  function handleDragStart(cardId: string) {
    setDraggedCardId(cardId);
  }

  function handleDrop(columnId: string) {
    if (!draggedCardId) return;

    // Find the target column to determine order
    const targetColumn = columns.find((c) => c.id === columnId);
    const newOrder = targetColumn ? targetColumn.cards.length : 0;

    onMoveCard(draggedCardId, columnId, newOrder);
    setDraggedCardId(null);
  }

  return (
    <div className="flex gap-4 overflow-x-auto p-4 h-full">
      {columns.map((column) => (
        <KanbanColumn
          key={column.id}
          column={column}
          onDragStart={handleDragStart}
          onDrop={handleDrop}
          onAddCard={onAddCard}
        />
      ))}

      {/* Add column button */}
      <div className="flex items-start pt-8">
        <Button
          variant="outline"
          className="h-10 w-10 shrink-0"
          size="icon"
          onClick={onAddColumn}
          title="Adicionar Coluna"
        >
          <Plus className="w-5 h-5" />
        </Button>
      </div>
    </div>
  );
}
