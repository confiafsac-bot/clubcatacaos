'use client';

import { useState } from 'react';
import Link from 'next/link';

const RUBROS = [
  { value: 'picanteria', label: 'Picantería' },
  { value: 'artesania', label: 'Artesanía' },
  { value: 'hospedaje', label: 'Hospedaje' },
  { value: 'tour', label: 'Tour / Ruta' },
  { value: 'otro', label: 'Otro' },
];

export default function AfiliarPage() {
  const [nombre, setNombre] = useState('');
  const [rubro, setRubro] = useState('picanteria');
  const [whatsapp, setWhatsapp] = useState('');
  const [precioReferencia, setPrecioReferencia] = useState('S/ 20 - S/ 50');
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMensaje(null);
    setError(null);

    try {
      const res = await fetch('/api/comercios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre,
          rubro,
          whatsapp,
          precio_referencia: precioReferencia,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || 'No se pudo registrar el comercio.');
      } else {
        setMensaje(
          'Solicitud registrada en estado pendiente_conciliacion. Quedará visible en el directorio al verificarse.'
        );
        setNombre('');
        setWhatsapp('');
      }
    } catch {
      setError('Error de red al enviar el registro.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 pt-5 space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-white">Afiliar Comercio</h1>
          <p className="text-xs text-slate-400">ClubCatacaos.com · Verificación local</p>
        </div>
        <Link href="/" className="text-xs text-emerald-400 hover:underline">
          Volver
        </Link>
      </header>

      <form
        onSubmit={onSubmit}
        className="rounded-3xl border border-slate-800 bg-[#101926] p-4 space-y-3.5"
      >
        <div>
          <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
            Nombre del negocio
          </label>
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Picantería La Chayo"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
              Rubro
            </label>
            <select
              value={rubro}
              onChange={(e) => setRubro(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              {RUBROS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
              Precio referencia
            </label>
            <input
              value={precioReferencia}
              onChange={(e) => setPrecioReferencia(e.target.value)}
              placeholder="S/ 25 - S/ 55"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
            WhatsApp (con código país)
          </label>
          <input
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="519XXXXXXXX"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-emerald-400 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-300 disabled:opacity-60"
        >
          {loading ? 'Enviando...' : 'Enviar solicitud de afiliación'}
        </button>

        {mensaje && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-200">
            {mensaje}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}
      </form>
    </main>
  );
}