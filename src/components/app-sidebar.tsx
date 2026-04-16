"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  MessageSquare,
  Users,
  KanbanSquare,
  Settings,
  Bot,
} from "lucide-react";

const navItems = [
  { href: "/conversations", label: "Conversas", icon: MessageSquare },
  { href: "/contacts", label: "Contatos", icon: Users },
  { href: "/kanban", label: "Kanban", icon: KanbanSquare },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-16 border-r bg-card flex flex-col items-center py-4 shrink-0">
      {/* Logo */}
      <Link href="/conversations" className="mb-6">
        <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
          <Bot className="w-6 h-6 text-primary-foreground" />
        </div>
      </Link>

      {/* Nav items */}
      <nav className="flex-1 flex flex-col items-center gap-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              }`}
            >
              <Icon className="w-5 h-5" />
            </Link>
          );
        })}
      </nav>

      {/* Settings */}
      <Link
        href="/settings/integrations"
        title="Configurações"
        className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
          pathname.startsWith("/settings")
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        }`}
      >
        <Settings className="w-5 h-5" />
      </Link>
    </aside>
  );
}
