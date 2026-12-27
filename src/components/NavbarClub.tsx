'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export function NavbarClub() {
  const pathname = usePathname();
  const items = [
    { href: '/', label: 'Directorio' },
    { href: '/afiliar', label: 'Afiliar comercio' },
    { href: '/oficina', label: 'Acceso comercios' },
  ];
  return (
    <header className="border-b border-slate-800 bg-[#0b1318]/95 px-4 py-3 text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <Link href="/" className="text-sm font-extrabold tracking-wide text-teal-300">
          CLUB CATACAOS
        </Link>
        <nav className="flex flex-wrap items-center gap-2">
          {items.map((item) => {
            const activo =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  activo
                    ? 'bg-teal-400 text-slate-950'
                    : 'border border-slate-700 bg-[#111c23] text-slate-200 hover:border-teal-400'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
