'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

function resolverDestino(raw: string | null): string {
  if (!raw) return '/admin/pagos';
  const limpio = raw.trim();
  if (!limpio.startsWith('/') || limpio.startsWith('//')) {
    return '/admin/pagos';
  }
  return limpio;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const destino = resolverDestino(searchParams.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.ok === false) {
        setError(data?.error || 'Credenciales inválidas.');
        return;
      }
      router.replace(destino);
      router.refresh();
    } catch {
      setError('Error de red al iniciar sesión.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-12 text-white">
      <div className="mx-auto max-w-md space-y-5 rounded-2xl border border-slate-800 bg-[#111c23] p-6">
        <div>
          <span className="inline-flex rounded-full border border-teal-400/35 bg-teal-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-200">
            Administración · Club Catacaos
          </span>
          <h1 className="mt-2 text-xl font-bold">Iniciar sesión</h1>
          <p className="mt-1 text-xs text-slate-400">
            Destino: <span className="font-mono text-slate-200">{destino}</span>
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Correo</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">Contraseña</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/70 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="w-full rounded-xl bg-teal-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
          >
            {cargando ? 'Entrando...' : 'Entrar'}
          </button>
        </form>

        <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
          <Link href="/pasaporte" className="hover:text-teal-300">
            Volver a Pasaporte
          </Link>
          <Link href="/" className="hover:text-teal-300">
            Inicio
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0b1318]" />}>
      <LoginForm />
    </Suspense>
  );
}