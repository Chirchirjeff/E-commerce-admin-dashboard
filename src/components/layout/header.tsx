'use client';

import * as React from 'react';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Button } from '@/components/ui/button';
import { Search, User, Menu, ChevronDown, Shield, LogOut, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { NotificationDropdown } from '@/components/notifications/NotificationDropdown';

interface HeaderProps {
  onMenuClick?: () => void;
  className?: string;
}

export function Header({ onMenuClick, className }: HeaderProps) {
  const { admin, logout } = useAuth();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  // Close on outside click
  React.useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Close on Escape
  React.useEffect(() => {
    if (!open) return;
    function handler(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open]);

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'Super Admin':     return 'bg-purple-500/10 text-purple-500';
      case 'Compliance HOD':  return 'bg-blue-500/10 text-blue-500';
      case 'KYC Officer':     return 'bg-green-500/10 text-green-500';
      case 'Support Admin':   return 'bg-orange-500/10 text-orange-500';
      default:                return 'bg-gray-500/10 text-gray-500';
    }
  };

  return (
    <header className={cn(
      'sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6',
      className,
    )}>
      {/* Mobile menu button */}
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenuClick}>
        <Menu className="h-5 w-5" />
      </Button>

      {/* Search */}
      <div className="hidden flex-1 max-w-md md:flex relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          aria-label="Search vendors, products, orders"
          className="h-9 w-full rounded-md border border-input bg-background pl-10 pr-4 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        />
      </div>

      {/* Right side */}
      <div className="flex flex-1 items-center justify-end gap-2 md:gap-4">
        {/* Role badge */}
        {admin?.role && (
          <div className={cn(
            'hidden md:flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
            getRoleColor(admin.role),
          )}>
            <Shield className="h-3 w-3" />
            {admin.role}
          </div>
        )}

        {/* Search — mobile only */}
        <Button variant="ghost" size="icon" className="md:hidden">
          <Search className="h-5 w-5" />
        </Button>

        {/* Notifications */}
        <NotificationDropdown />

        {/* Theme toggle */}
        <ThemeToggle />

        {/* ── User menu ── */}
        <div ref={containerRef} className="relative flex items-center gap-3 border-l pl-3 md:pl-4">
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-haspopup="true"
            aria-label="User menu"
            className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <User className="h-4 w-4" />
            </div>
            <div className="hidden text-left md:block">
              <p className="text-sm font-medium leading-none">{admin?.name || 'Admin'}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{admin?.email || 'admin@store.com'}</p>
            </div>
            <ChevronDown
              className={cn(
                'hidden h-4 w-4 text-muted-foreground transition-transform duration-150 md:block',
                open && 'rotate-180',
              )}
            />
          </button>

          {/* Dropdown panel */}
          {open && (
            <div
              role="menu"
              className="absolute right-0 top-full mt-2 w-56 rounded-lg border bg-popover p-1 shadow-md"
            >
              {/* Identity */}
              <div className="border-b px-3 py-2.5">
                <p className="truncate text-sm font-medium">{admin?.name || 'Admin'}</p>
                <p className="truncate text-xs text-muted-foreground">{admin?.email || ''}</p>
                {admin?.role && (
                  <span className={cn(
                    'mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                    getRoleColor(admin.role),
                  )}>
                    <Shield className="h-3 w-3" />
                    {admin.role}
                  </span>
                )}
              </div>

              {/* Actions */}
              <div className="pt-1">
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  onClick={() => setOpen(false)}
                >
                  <Settings className="h-4 w-4" />
                  Settings
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm text-red-500 hover:bg-red-500/10 hover:text-red-600"
                  onClick={() => { setOpen(false); logout(); }}
                >
                  <LogOut className="h-4 w-4" />
                  Log out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}