'use client';
import { useState, FormEvent } from 'react';
import Link from 'next/link';
type Props = {
  codigoInicial?: string;
};
export default function PasaporteFormulario({ codigoInicial }: Props) {
  const [plan, setPlan] = useState<'semanal' | 'anual'>('semanal');
  const [nombre, setNombre] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [operacion, setOperacion] = useState('');
  const [codigo] = useState(codigoInicial || '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState<{
    codigoRef: string;
    monto: number;
  } | null>(null);
  const monto = plan === 'anual' ? 60 : 15;
  async function manejarEnvio(e: FormEvent) {
    e.preventDefault();
    setError('');
    setEnviando(true);
    const refFinal =
      codigo.trim().toUpperCase() ||
      `CC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      const res = await fetch('/api/pagos/conciliar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'socio_pase',
          referencia_id: refFinal,
          codigo_ref: refFinal,
          monto,
          medio_pago: 'yape_plin',
          numero_operacion: operacion.trim() || undefined,
          nombre: nombre.trim(),
          whatsapp: whatsapp.trim(),
          plan,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'No se pudo registrar el comprobante.');
        setEnviando(false);
        return;
      }
      setResultado({ codigoRef: refFinal, monto });
    } catch {
      setError('Error de conexión. Intenta nuevamente.');
    } finally {
      setEnviando(false);
    }
  }
  if (resultado) {
    return (
      <section className="rounded-3xl border border-emerald-500/40 bg-[#101926] p-5 space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 text-xl font-bold">
          ✓
        </div>
        <h2 className="text-lg font-bold text-white">Solicitud enviada</h2>
        <p className="text-xs text-slate-300">
          Tu pago de <strong>S/ {resultado.monto.toFixed(2)}</strong> para el
          código{' '}
          <span className="font-mono text-emerald-400">
            {resultado.codigoRef}
          </span>{' '}
          quedó <strong>en revisión</strong>. Apenas sea aprobado en Telegram, tu
          QR se activará automáticamente.
        </p>
        <div className="pt-2 flex flex-col gap-2">
          <Link
            href={`/pasaporte?codigo=${encodeURIComponent(resultado.codigoRef)}`}
            className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400"
          >
            Ver estado de mi pase
          </Link>
        </div>
      </section>
    );
  }
  return (
    <form
      onSubmit={manejarEnvio}
      className="rounded-3xl border border-slate-800 bg-[#101926] p-5 space-y-4"
    >
      <div>
        <h1 className="text-lg font-bold text-white">Activa tu Pasaporte</h1>
        <p className="text-xs text-slate-400">
          Elige tu plan, realiza tu Yape/Plin y envía tu comprobante para
          activación inmediata.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setPlan('semanal')}
          className={`rounded-2xl border p-3 text-left transition ${
            plan === 'semanal'
              ? 'border-emerald-400 bg-emerald-500/15 text-white'
              : 'border-slate-700 bg-slate-900/60 text-slate-300'
          }`}
        >
          <p className="text-xs font-semibold">Pase Semanal</p>
          <p className="text-lg font-bold text-emerald-400">S/ 15</p>
        </button>
        <button
          type="button"
          onClick={() => setPlan('anual')}
          className={`rounded-2xl border p-3 text-left transition ${
            plan === 'anual'
              ? 'border-emerald-400 bg-emerald-500/15 text-white'
              : 'border-slate-700 bg-slate-900/60 text-slate-300'
          }`}
        >
          <p className="text-xs font-semibold">Pase Anual</p>
          <p className="text-lg font-bold text-emerald-400">S/ 60</p>
        </button>
      </div>
      <div className="space-y-3">
        <div>
          <label className="block text-xs text-slate-300 mb-1">
            Nombre completo
          </label>
          <input
            type="text"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. María López"
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-300 mb-1">WhatsApp</label>
          <input
            type="tel"
            required
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="Ej. 999 888 777"
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-300 mb-1">
            N.° de operación Yape / Plin
          </label>
          <input
            type="text"
            required
            value={operacion}
            onChange={(e) => setOperacion(e.target.value)}
            placeholder="Ej. 12345678"
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>
      </div>
      {error && (
        <p className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={enviando}
        className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
      >
        {enviando
          ? 'Enviando comprobante...'
          : `Enviar comprobante (S/ ${monto}.00)`}
      </button>
    </form>
  );
}
