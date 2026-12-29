'use client';

import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function LoginContenido() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextRaw = searchParams.get('next') || '/validar';
  const nextPath = nextRaw.startsWith('/') ? nextRaw : '/validar';

  const [modo, setModo] = useState<'login' | 'registro'>('login');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState<'turista' | 'comercio'>('comercio');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCargando(true);

    try {
      const endpoint =
        modo === 'login' ? '/api/auth/login' : '/api/auth/registro';
      const payload =
        modo === 'login'
          ? { email: email.trim().toLowerCase(), password }
          : {
              nombre: nombre.trim() || null,
              email: email.trim().toLowerCase(),
              password,
              rol,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.ok) {
        setError(data?.error || 'No se pudo completar el acceso.');
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch {
      setError('Error de red al conectar con el servidor.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-10 pb-24 text-white">
      <div className="mx-auto max-w-md space-y-5">
        <header className="flex items-center justify-between">
          <div>
            <span className="inline-flex rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              Club Catacaos · Acceso
            </span>
            <h1 className="mt-2 text-2xl font-bold">
              {modo === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
            </h1>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-xs text-slate-200 hover:border-teal-400"
          >
            Inicio
          </Link>
        </header>

        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-800 bg-[#111c23] p-1.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setModo('login');
              setError(null);
            }}
            className={`rounded-xl py-2.5 transition ${
              modo === 'login'
                ? 'bg-teal-400 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800/60'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              setModo('registro');
              setError(null);
            }}
            className={`rounded-xl py-2.5 transition ${
              modo === 'registro'
                ? 'bg-teal-400 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800/60'
            }`}
          >
            Registrarse
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/70 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-800 bg-[#111c23] p-5"
        >
          {modo === 'registro' && (
            <>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Nombre o responsable
                </label>
                <input
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Tu nombre"
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Tipo de cuenta
                </label>
                <select
                  value={rol}
                  onChange={(e) =>
                    setRol(e.target.value === 'turista' ? 'turista' : 'comercio')
                  }
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
                >
                  <option value="comercio">Negocio / Comercio</option>
                  <option value="turista">Visitante / Carnet QR</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Correo electrónico *
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Contraseña *
            </label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={
                modo === 'login' ? 'current-password' : 'new-password'
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
            />
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
          >
            {cargando
              ? 'PROCESANDO...'
              : modo === 'login'
              ? 'INICIAR SESIÓN'
              : 'CREAR CUENTA Y ENTRAR'}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0b1318] px-4 py-10 text-sm text-slate-400">
          Cargando acceso...
        </main>
      }
    >
      <LoginContenido />
    </Suspense>
  );
}