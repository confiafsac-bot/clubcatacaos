'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
type ComercioItem = {
  id: string;
  nombre: string;
  rubro?: string | null;
  direccion?: string | null;
  verificado?: boolean | null;
  estado_operativo?: string | null;
};
const STORAGE_KEY = 'clubcatacaos_comercio_activo_id';
export default function IngresoOficinaPage() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState('');
  const [comercios, setComercios] = useState<ComercioItem[]>([]);
  const [seleccionadoId, setSeleccionadoId] = useState('');
  const [pin, setPin] = useState('');
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setCargando(true);
      try {
        const res = await fetch(
          `/api/comercios/buscar?q=${encodeURIComponent(busqueda.trim())}`
        );
        const data = await res.json();
        if (!active || !res.ok) return;
        const lista: ComercioItem[] = Array.isArray(data.comercios)
          ? data.comercios
          : [];
        setComercios(lista);
        let guardado = '';
        try {
          guardado = window.localStorage.getItem(STORAGE_KEY) || '';
        } catch {}
        if (guardado && lista.some((c) => c.id === guardado)) {
          setSeleccionadoId((prev) => prev || guardado);
        } else if (lista.length > 0) {
          setSeleccionadoId((prev) =>
            lista.some((c) => c.id === prev) ? prev : lista[0].id
          );
        }
      } finally {
        if (active) setCargando(false);
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [busqueda]);
  const handleIngresar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!seleccionadoId) {
      setError('Selecciona tu comercio de la lista.');
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch(
        `/api/comercios/${encodeURIComponent(seleccionadoId)}/oficina/auth`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo iniciar sesión en la oficina.');
        return;
      }
      try {
        window.localStorage.setItem(STORAGE_KEY, seleccionadoId);
      } catch {}
      router.push(`/comercios/${encodeURIComponent(seleccionadoId)}/oficina`);
    } catch {
      setError('Error de red al validar el PIN.');
    } finally {
      setEnviando(false);
    }
  };
  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-10 text-white">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              Club Catacaos · Negocios
            </p>
            <h1 className="text-2xl font-bold">Ingreso a Oficina del Comercio</h1>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-400"
          >
            ← Directorio
          </Link>
        </div>
        <form
          onSubmit={handleIngresar}
          className="space-y-4 rounded-2xl border border-slate-800 bg-[#111c23] p-6"
        >
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/70 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Buscar tu negocio
            </label>
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Escribe el nombre de tu comercio..."
              className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm text-white outline-none focus:border-teal-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Comercio
            </label>
            {cargando ? (
              <p className="text-xs text-slate-400">Buscando comercios...</p>
            ) : comercios.length === 0 ? (
              <p className="text-xs text-slate-400">
                No se encontraron comercios con ese nombre.
              </p>
            ) : (
              <select
                value={seleccionadoId}
                onChange={(e) => setSeleccionadoId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm text-white outline-none focus:border-teal-400"
              >
                {comercios.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} {c.rubro ? `(${c.rubro})` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              PIN de caja
            </label>
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="4 a 8 dígitos"
              required
              className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm text-white outline-none focus:border-teal-400"
            />
          </div>
          <button
            type="submit"
            disabled={enviando || !seleccionadoId}
            className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
          >
            {enviando ? 'Verificando PIN...' : 'Entrar a mi Oficina'}
          </button>
          <div className="pt-2 text-center text-xs text-slate-400">
            ¿Aún no afilias tu local?{' '}
            <Link href="/afiliar" className="font-semibold text-teal-300 hover:underline">
              Registrar comercio (S/ 30/mes)
            </Link>
          </div>
        </form>
      </div>
    </main>
  );
}
