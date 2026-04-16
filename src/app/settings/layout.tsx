"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import {
  Key,
  Brain,
  Calendar,
  CreditCard,
  Headset,
  Inbox,
  ArrowLeft,
} from "lucide-react";

const settingsTabs = [
  { href: "/settings/integrations", label: "Integrações", icon: Key },
  { href: "/settings/inboxes", label: "Canais", icon: Inbox },
  { href: "/settings/ai", label: "Inteligência Artificial", icon: Brain },
  { href: "/settings/scheduling", label: "Agendamento", icon: Calendar },
  { href: "/settings/payments", label: "Pagamentos", icon: CreditCard },
  { href: "/settings/attendance", label: "Atendimento", icon: Headset },
];

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-screen bg-background">
      <AppSidebar />
      {/* Settings sidebar */}
      <aside className="w-56 border-r bg-card flex flex-col shrink-0">
        <div className="p-4 border-b">
          <Link
            href="/conversations"
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </Link>
          <h2 className="font-semibold mt-3">Configurações</h2>
        </div>
        <nav className="flex-1 p-2 space-y-0.5">
          {settingsTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground font-medium"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      {/* Settings content */}
      <main className="flex-1 overflow-auto">
        <div className="max-w-4xl mx-auto p-8">{children}</div>
      </main>
    </div>
  );
}
