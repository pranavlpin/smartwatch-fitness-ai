'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, BarChart3, Calendar, Target, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useAuthStore } from '@/stores/auth-store';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Today', href: '/', icon: <Home className="h-5 w-5" /> },
  { label: 'Weekly', href: '/week', icon: <BarChart3 className="h-5 w-5" /> },
  { label: 'Plan', href: '/plan', icon: <Calendar className="h-5 w-5" /> },
  { label: 'Goals', href: '/goals', icon: <Target className="h-5 w-5" /> },
];

export interface SidebarProps {
  readonly className?: string;
}

export function Sidebar({ className }: SidebarProps): React.ReactElement {
  const pathname = usePathname();
  const logout = useAuthStore((s) => s.logout);

  return (
    <aside className={cn('flex h-full flex-col border-r bg-card px-3 py-4', className)}>
      <div className="mb-6 px-3">
        <h1 className="text-lg font-bold">Fitness Planner</h1>
        <p className="text-xs text-muted-foreground">AI-powered health tracking</p>
      </div>
      <nav className="flex-1 space-y-1">
        {NAV_ITEMS.map((item) => (
          <Button
            key={item.href}
            variant={pathname === item.href ? 'secondary' : 'ghost'}
            className="w-full justify-start gap-3"
            asChild
          >
            <Link href={item.href}>
              {item.icon}
              {item.label}
            </Link>
          </Button>
        ))}
      </nav>
      <Separator className="my-3" />
      <Button variant="ghost" className="w-full justify-start gap-3 text-muted-foreground" onClick={logout}>
        <LogOut className="h-5 w-5" />
        Logout
      </Button>
    </aside>
  );
}
