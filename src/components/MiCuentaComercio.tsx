'use client';

import { useEffect, useState } from 'react';

type Comercio = {
  id: string;
  nombre: string;
  categoria?: string | null;
  direccion?: string | null;
  horario?: string | null;
  rango_precios?: string | null;
  descuento_pct: number;
  estado_abierto: boolean;
};

type Props = {
  comercioId: string;
};

export function MiCuentaComercio({ comercioId }: Props) {
  const [comercio, setComercio] = useState<Comercio | null>(null);
  const [horario, setHorario] = useState('');
  const [rangoPrecios, setRangoPrecios] = useState('');
  const [descuentoPct, setDescuentoPct] = useState('10');
  const [estadoAbierto, setEstadoAbierto] = useState(true);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);

  useEffect(() => {
    if (!comercioId) return;
    setCargando(true);
    fetch(`/api/comercios/mi-cuenta?id=${encodeURIComponent(comercioId)}`)
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!ok) {
          setMensaje({ tipo: 'err', texto: d.error ?? 'No se pudo cargar el comercio.' });
          return;
        }
        const c = d.comercio as Comercio;
        setComercio(c);
        setHorario(c.horario ?? '');
        setRangoPrecios(c.rango_precios ?? '');
        setDescuentoPct(String(c.descuento_pct ?? 10));
        setEstadoAbierto(Boolean(c.estado_abierto));
      })
      .catch(() => setMensaje({ tipo: 'err', texto: 'Error de red al cargar datos.' }))
      .finally(() => setCargando(false));
  }, [comercioId]);

  async function guardarCambios(e: React.FormEvent) {
    e.preventDefault();
    setCargando(true);
    setMensaje(null);

    try {
      const res = await fetch('/api/comercios/mi-cuenta', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: comercioId,
          horario,
          rango_precios: rangoPrecios,
          descuento_pct: Number(descuentoPct),
          estado_abierto: estadoAbierto,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensaje({ tipo: 'err', texto: data.error ?? 'Error al guardar.' });
      } else {
        setComercio(data.comercio);
        setMensaje({ tipo: 'ok', texto: 'Cambios guardados y reflejados en tu ficha.' });
      }
    } catch {
      setMensaje({ tipo: 'err', texto: 'Error de red al guardar cambios.' });
    } finally {
      setCargando(false);
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-white">Mi Cuenta</h1>
        <p className="text-sm text-slate-400">
          {comercio ? comercio.nombre : 'Configuración del local'}
        </p>
      </div>

      <form
        onSubmit={guardarCambios}
        className="space-y-4 rounded-2xl border border-slate-800 bg-[#111c23] p-4"
      >
        {/* Estado Abierto / Cerrado */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <p className="text-sm font-semibold text-white">Estado del local hoy</p>
            <p className="text-xs text-slate-400">
              {estadoAbierto ? 'Abierto · Visible como activo' : 'Cerrado temporalmente'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEstadoAbierto((v) => !v)}
            className={`relative h-6 w-11 rounded-full transition-colors ${
              estadoAbierto ? 'bg-teal-400' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                estadoAbierto ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        {/* Horario */}
        <div>
          <label className="mb-1.5 block text-xs text-slate-300">Horario de atención</label>
          <input
            value={horario}
            onChange={(e) => setHorario(e.target.value)}
            placeholder="Ej. Lun-Dom 8:00 a.m. - 6:00 p.m."
            className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
          />
        </div>

        {/* Rango de precios */}
        <div>
          <label className="mb-1.5 block text-xs text-slate-300">Rango de precios</label>
          <input
            value={rangoPrecios}
            onChange={(e) => setRangoPrecios(e.target.value)}
            placeholder="Ej. S/. 25 - S/. 55"
            className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
          />
        </div>

        {/* Porcentaje de beneficio */}
        <div>
          <label className="mb-1.5 block text-xs text-slate-300">
            Beneficio ClubCatacaos (% descuento)
          </label>
          <input
            type="number"
            min="0"
            max="50"
            step="1"
            value={descuentoPct}
            onChange={(e) => setDescuentoPct(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
          />
        </div>

        <button
          type="submit"
          disabled={cargando}
          className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
        >
          {cargando ? 'GUARDANDO...' : 'GUARDAR CAMBIOS'}
        </button>
      </form>

      {mensaje && (
        <p
          className={`rounded-xl px-3 py-2 text-xs ${
            mensaje.tipo === 'ok'
              ? 'border border-emerald-500/40 bg-emerald-950/70 text-emerald-300'
              : 'border border-rose-500/40 bg-rose-950/70 text-rose-300'
          }`}
        >
          {mensaje.texto}
        </p>
      )}
    </section>
  );
}