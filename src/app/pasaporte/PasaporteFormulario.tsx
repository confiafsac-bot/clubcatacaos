'use client';

import { useState, FormEvent, ChangeEvent } from 'react';
import Link from 'next/link';

type Props = {
  codigoInicial?: string;
};

type PlanKey = 'quincenal_5' | 'mensual_5' | 'anual_50';

const PLANES: Record<
  PlanKey,
  {
    titulo: string;
    precioTexto: string;
    monto: number;
    vigenciaDias: number;
    resumen: string;
  }
> = {
  quincenal_5: {
    titulo: '15 días',
    precioTexto: 'S/ 5',
    monto: 5,
    vigenciaDias: 15,
    resumen: '15 días (visita rápida)',
  },
  mensual_5: {
    titulo: 'Mensual',
    precioTexto: 'S/ 5/mes',
    monto: 5,
    vigenciaDias: 30,
    resumen: '30 días (recurrente)',
  },
  anual_50: {
    titulo: 'Anual · Ganga',
    precioTexto: 'S/ 50',
    monto: 50,
    vigenciaDias: 365,
    resumen: '365 días (ahorro anual)',
  },
};

const TITULAR_COBRO = 'Ernesto Mogrovejo';
const CANAL_COBRO = 'Yape / Plin / Otros bancos / Banco Dale';

export default function PasaporteFormulario({ codigoInicial }: Props) {
  const [plan, setPlan] = useState<PlanKey>('quincenal_5');
  const [nombre, setNombre] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [voucherFile, setVoucherFile] = useState<File | null>(null);
  const [codigo] = useState(codigoInicial || '');
  const [copiado, setCopiado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState<{
    codigoRef: string;
    monto: number;
    vigenciaTexto: string;
  } | null>(null);

  const cfg = PLANES[plan];

  function manejarArchivo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setVoucherFile(null);
      return;
    }
    if (!file.type.startsWith('image/')) {
      setError('Sube una captura o foto del voucher (JPG, PNG o WEBP).');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('La imagen supera los 6 MB. Toma una captura más ligera.');
      return;
    }
    setError('');
    setVoucherFile(file);
  }

  async function copiarInstrucciones() {
    const texto = `Titular: ${TITULAR_COBRO} | Canales: ${CANAL_COBRO} | Monto: S/ ${cfg.monto}.00`;
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  async function manejarEnvio(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!voucherFile) {
      setError('Adjunta la foto o captura de tu voucher para activar.');
      return;
    }

    setEnviando(true);

    const refFinal =
      codigo.trim().toUpperCase() ||
      `CC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    try {
      const formData = new FormData();
      formData.append('tipo', 'socio_pase');
      formData.append('referencia_id', refFinal);
      formData.append('codigo_ref', refFinal);
      formData.append('monto', String(cfg.monto));
      formData.append('vigencia_dias', String(cfg.vigenciaDias));
      formData.append('medio_pago', 'voucher_yape_plin_dale_interbancario');
      formData.append('titular_cobro', TITULAR_COBRO);
      formData.append('nombre', nombre.trim());
      formData.append('whatsapp', whatsapp.trim());
      formData.append('plan', plan);
      formData.append('notificar_telegram', 'true');
      formData.append('voucher', voucherFile);

      const res = await fetch('/api/pagos/conciliar', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'No se pudo enviar el voucher.');
        setEnviando(false);
        return;
      }

      setResultado({
        codigoRef: data?.codigo_ref || refFinal,
        monto: cfg.monto,
        vigenciaTexto: cfg.resumen,
      });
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
        <h2 className="text-lg font-bold text-white">Voucher enviado</h2>
        <p className="text-xs text-slate-300">
          Pago de <strong>S/ {resultado.monto.toFixed(2)}</strong> (
          {resultado.vigenciaTexto}) para{' '}
          <span className="font-mono text-emerald-400">
            {resultado.codigoRef}
          </span>
          . Ya se notificó a Telegram para darle el alta rápido.
        </p>
        <Link
          href={`/pasaporte?codigo=${encodeURIComponent(resultado.codigoRef)}`}
          className="block rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400"
        >
          Ver estado de mi pase
        </Link>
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
          Uso masivo en los 10 comercios aliados de Catacaos. Paga, sube tu
          voucher y te damos el alta al toque.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(PLANES) as PlanKey[]).map((key) => {
          const item = PLANES[key];
          const activo = plan === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setPlan(key)}
              className={`rounded-2xl border p-2.5 text-left transition ${
                activo
                  ? 'border-emerald-400 bg-emerald-500/15 text-white'
                  : 'border-slate-700 bg-slate-900/60 text-slate-300'
              }`}
            >
              <p className="text-[11px] font-semibold leading-tight">
                {item.titulo}
              </p>
              <p className="text-base font-bold text-emerald-400 mt-0.5">
                {item.precioTexto}
              </p>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/25 p-3.5 space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-emerald-300">
            Instrucciones de pago (S/ {cfg.monto}.00)
          </span>
          <button
            type="button"
            onClick={copiarInstrucciones}
            className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
          >
            {copiado ? 'Copiado' : 'Copiar datos'}
          </button>
        </div>
        <p className="text-slate-200">
          Titular: <strong>{TITULAR_COBRO}</strong>
        </p>
        <p className="text-slate-300">
          Desde <strong>Plin</strong> o <strong>Yape a otros bancos</strong>,
          transferencia interbancaria o <strong>Banco Dale</strong>.
        </p>
        <p className="text-[11px] text-slate-400">
          Completa tus datos de cobro (CCI / número / QR) en el backend o
          configuración de pagos antes de abrir al público.
        </p>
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
            Foto o captura del voucher
          </label>
          <input
            type="file"
            accept="image/*"
            required
            onChange={manejarArchivo}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-500/20 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-emerald-300 hover:file:bg-emerald-500/30"
          />
          {voucherFile && (
            <p className="mt-1 text-[11px] text-emerald-400 truncate">
              Listo: {voucherFile.name}
            </p>
          )}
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
          ? 'Enviando voucher...'
          : `Enviar voucher y avisar (S/ ${cfg.monto}.00)`}
      </button>
    </form>
  );
}