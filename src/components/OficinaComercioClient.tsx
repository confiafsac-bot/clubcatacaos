'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type OfertaItem = {
  id: string;
  titulo: string;
  descripcion?: string | null;
  tipo: 'porcentaje_cuenta' | 'item_gratis' | 'precio_fijo' | 'combo';
  valor: number;
  item_objetivo?: string | null;
  dias_semana: number[];
  hora_inicio: string;
  hora_fin: string;
  stock_maximo?: number | null;
  canjes_realizados: number;
  activa: boolean;
  evaluacion?: { vigente: boolean; motivo?: string };
};

type Metricas = {
  canjesMes: number;
  descuentoTotal: number;
  ofertasActivas: number;
};

const DIAS_LABEL = [
  { d: 1, label: 'Lun' },
  { d: 2, label: 'Mar' },
  { d: 3, label: 'Mié' },
  { d: 4, label: 'Jue' },
  { d: 5, label: 'Vie' },
  { d: 6, label: 'Sáb' },
  { d: 0, label: 'Dom' },
];

export function OficinaComercioClient({
  comercioId,
  nombreComercio,
  estadoOperativo,
  metricasIniciales,
}: {
  comercioId: string;
  nombreComercio: string;
  estadoOperativo: string;
  metricasIniciales: Metricas;
}) {
  const [autenticado, setAutenticado] = useState(false);
  const [verificandoSesion, setVerificandoSesion] = useState(true);
  const [pin, setPin] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [ofertas, setOfertas] = useState<OfertaItem[]>([]);
  const [cargandoOfertas, setCargandoOfertas] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  // Formulario de nueva oferta
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState<'item_gratis' | 'porcentaje_cuenta' | 'precio_fijo' | 'combo'>('item_gratis');
  const [valor, setValor] = useState('0');
  const [itemObjetivo, setItemObjetivo] = useState('');
  const [diasSeleccionados, setDiasSeleccionados] = useState<number[]>([2]); // Martes por defecto
  const [horaInicio, setHoraInicio] = useState('17:00');
  const [horaFin, setHoraFin] = useState('18:00');
  const [stockMaximo, setStockMaximo] = useState('20');
  const [guardando, setGuardando] = useState(false);

  const cargarOfertas = async () => {
    setCargandoOfertas(true);
    try {
      const res = await fetch(`/api/comercios/${encodeURIComponent(comercioId)}/ofertas`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.ofertas)) {
        setOfertas(data.ofertas);
      }
    } finally {
      setCargandoOfertas(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/comercios/${encodeURIComponent(comercioId)}/oficina/auth`);
        const data = await res.json();
        if (!active) return;
        setAutenticado(Boolean(data.autenticado));
        if (data.autenticado) {
          await cargarOfertas();
        }
      } finally {
        if (active) setVerificandoSesion(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [comercioId]);

  const handleLoginPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch(`/api/comercios/${encodeURIComponent(comercioId)}/oficina/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || 'No se pudo validar el PIN.');
      return;
    }
    setAutenticado(true);
    setPin('');
    await cargarOfertas();
  };

  const toggleDia = (dia: number) => {
    setDiasSeleccionados((prev) =>
      prev.includes(dia) ? prev.filter((d) => d !== dia) : [...prev, dia]
    );
  };

  const handleCrearOferta = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensaje(null);
    if (!titulo.trim()) return;

    setGuardando(true);
    try {
      const res = await fetch(`/api/comercios/${encodeURIComponent(comercioId)}/ofertas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo: titulo.trim(),
          tipo,
          valor: Number(valor) || 0,
          item_objetivo: itemObjetivo.trim() || null,
          dias_semana: diasSeleccionados.length ? diasSeleccionados : [0, 1, 2, 3, 4, 5, 6],
          hora_inicio: horaInicio,
          hora_fin: horaFin,
          stock_maximo: stockMaximo ? Number(stockMaximo) : null,
          activa: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensaje(data.error || 'No se pudo crear la oferta.');
        return;
      }
      setTitulo('');
      setItemObjetivo('');
      setMensaje('Oferta publicada con ventana horaria de Lima.');
      await cargarOfertas();
    } finally {
      setGuardando(false);
    }
  };

  const handleToggleOferta = async (oferta: OfertaItem) => {
    const res = await fetch(
      `/api/comercios/${encodeURIComponent(comercioId)}/ofertas/${encodeURIComponent(oferta.id)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activa: !oferta.activa }),
      }
    );
    if (res.ok) {
      await cargarOfertas();
    }
  };

  if (verificandoSesion) {
    return <p className="text-sm text-slate-400">Verificando acceso a la oficina...</p>;
  }

  if (!autenticado) {
    return (
      <form
        onSubmit={handleLoginPin}
        className="mx-auto max-w-md space-y-4 rounded-2xl border border-slate-800 bg-[#111c23] p-6"
      >
        <h2 className="text-lg font-bold text-white">Acceso a Oficina de {nombreComercio}</h2>
        <p className="text-xs text-slate-300">
          Ingresa tu PIN de caja (si aún no tienes uno, el primero que ingreses quedará asignado).
        </p>

        {authError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/70 px-3 py-2 text-xs text-rose-200">
            {authError}
          </div>
        )}

        <input
          type="password"
          inputMode="numeric"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="PIN de 4 a 8 dígitos"
          className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm text-white outline-none focus:border-teal-400"
          required
        />

        <button
          type="submit"
          className="w-full rounded-xl bg-teal-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-teal-300"
        >
          Entrar a la Oficina
        </button>
      </form>
    );
  }

  const ofertasActivasCount = ofertas.filter((o) => o.activa).length || metricasIniciales.ofertasActivas;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#111c23] p-4">
        <div>
          <span className="text-[11px] uppercase tracking-wider text-teal-300">
            Estado: {estadoOperativo}
          </span>
          <h2 className="text-xl font-bold text-white">{nombreComercio}</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`/comercios/${encodeURIComponent(comercioId)}`}
            className="rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-400"
          >
            Ver ficha pública
          </Link>
          <Link
            href={`/validar?comercio_id=${encodeURIComponent(comercioId)}`}
            className="rounded-xl bg-teal-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-teal-300"
          >
            Abrir caja / Validar QR
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-4">
          <p className="text-xs text-slate-400">Canjes del mes</p>
          <p className="mt-1 text-2xl font-bold text-white">{metricasIniciales.canjesMes}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-4">
          <p className="text-xs text-slate-400">Descuento acumulado (S/)</p>
          <p className="mt-1 text-2xl font-bold text-teal-300">
            S/ {metricasIniciales.descuentoTotal.toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-4">
          <p className="text-xs text-slate-400">Ofertas activas</p>
          <p className="mt-1 text-2xl font-bold text-emerald-300">{ofertasActivasCount}</p>
        </div>
      </div>

      <form
        onSubmit={handleCrearOferta}
        className="space-y-4 rounded-2xl border border-slate-800 bg-[#111c23] p-5"
      >
        <h3 className="text-base font-bold text-white">Publicar oferta programada</h3>

        {mensaje && (
          <div className="rounded-xl border border-teal-500/40 bg-teal-950/50 px-3 py-2 text-xs text-teal-200">
            {mensaje}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Ej: Porción de papas gratis"
            className="rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
            required
          />
          <select
            value={tipo}
            onChange={(e) => setTipo(e.target.value as typeof tipo)}
            className="rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
          >
            <option value="item_gratis">Ítem gratis</option>
            <option value="porcentaje_cuenta">% descuento en cuenta</option>
            <option value="precio_fijo">Precio fijo / promo</option>
            <option value="combo">Combo</option>
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            value={itemObjetivo}
            onChange={(e) => setItemObjetivo(e.target.value)}
            placeholder="Producto (ej: Blusa lino)"
            className="rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
          />
          <input
            type="number"
            step="0.5"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="Valor (% o S/)"
            className="rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
          />
          <input
            type="number"
            min="1"
            value={stockMaximo}
            onChange={(e) => setStockMaximo(e.target.value)}
            placeholder="Cupo máx. canjes"
            className="rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {DIAS_LABEL.map(({ d, label }) => {
            const activo = diasSeleccionados.includes(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => toggleDia(d)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  activo
                    ? 'bg-teal-400 text-slate-950'
                    : 'border border-slate-700 bg-[#0b1318] text-slate-300'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-slate-300">
            Hora inicio (Lima)
            <input
              type="time"
              value={horaInicio}
              onChange={(e) => setHoraInicio(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm text-white"
            />
          </label>
          <label className="text-xs text-slate-300">
            Hora fin (Lima)
            <input
              type="time"
              value={horaFin}
              onChange={(e) => setHoraFin(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm text-white"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={guardando}
          className="rounded-xl bg-teal-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
        >
          {guardando ? 'Publicando...' : 'Guardar oferta'}
        </button>
      </form>

      <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-5">
        <h3 className="text-base font-bold text-white">Ofertas configuradas</h3>
        {cargandoOfertas ? (
          <p className="text-xs text-slate-400">Cargando ofertas...</p>
        ) : ofertas.length === 0 ? (
          <p className="text-xs text-slate-400">Aún no has creado ofertas.</p>
        ) : (
          <div className="space-y-2.5">
            {ofertas.map((o) => (
              <div
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b1318] p-3.5"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">{o.titulo}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        o.evaluacion?.vigente
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {o.evaluacion?.vigente ? 'Vigente ahora' : 'Fuera de ventana'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {o.hora_inicio}–{o.hora_fin} · Canjes: {o.canjes_realizados}
                    {o.stock_maximo ? `/${o.stock_maximo}` : ''}
                    {o.item_objetivo ? ` · Ítem: ${o.item_objetivo}` : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleOferta(o)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    o.activa
                      ? 'border border-amber-500/40 bg-amber-500/10 text-amber-200'
                      : 'border border-teal-500/40 bg-teal-500/10 text-teal-200'
                  }`}
                >
                  {o.activa ? 'Pausar' : 'Activar'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}