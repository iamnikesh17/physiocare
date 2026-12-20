'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Button, Loading } from '@/components/ui';
import { logout, useCurrentUser } from '@/features/auth/api';
import { can } from '@/features/auth/permissions';
import type { CurrentUser } from '@/lib/types';

const NAV: { href: string; label: string; show?: (u: CurrentUser) => boolean }[] = [
  { href: '/', label: 'Dashboard' },
  { href: '/patients', label: 'Patients' },
  { href: '/appointments', label: 'Appointments' },
  { href: '/plans', label: 'Treatment plans' },
  { href: '/users', label: 'Staff', show: can.manageUsers },
];

const roleLabel = { ADMIN: 'Admin', THERAPIST: 'Therapist', RECEPTIONIST: 'Receptionist' } as const;

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data: user, isLoading } = useCurrentUser();

  if (isLoading || !user) return <Loading />;

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="px-5 py-4 text-lg font-semibold text-teal-800">PhysioCare</div>
        <nav className="flex-1 space-y-0.5 px-3">
          {NAV.filter((item) => !item.show || item.show(user)).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                'block rounded-md px-3 py-2 text-sm font-medium',
                isActive(item.href) ? 'bg-teal-50 text-teal-800' : 'text-slate-600 hover:bg-slate-50',
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-4 text-sm">
          <p className="font-medium text-slate-900">{user.name}</p>
          <p className="mb-3 text-xs text-slate-500">{roleLabel[user.role]}</p>
          <Button variant="secondary" className="w-full" onClick={logout}>
            Sign out
          </Button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-8 py-6">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
