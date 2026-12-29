'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next') || '/admin/pagos';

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
      router.push(next.startsWith('/') ? next : '/admin/pagos');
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
          <h1 className="text-xl font-bold">Iniciar sesión · Club Catacaos</h1>
          <p className="mt-1 text-xs text-slate-400">Acceso para cuentas y administración.</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Correo</label>
            <input
              type="email"
              required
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
            className="w-full rounded-xl bg-teal-400 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-50"
          >
            {cargando ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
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