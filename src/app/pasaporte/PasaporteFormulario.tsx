'use client';
import { useState, FormEvent, ChangeEvent } from 'react';
import Link from 'next/link';
type Props = {
  codigoInicial?: string;
};
const MONTO_ANUAL = 50;
const VIGENCIA_DIAS = 365;
const TITULAR_COBRO = 'E. Nogrovejo';
const INSTRUCCION_PAGO = 'Plin / Yape a Otros Bancos - Banco Dale';
export default function PasaporteFormulario({ codigoInicial }: Props) {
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
  } | null>(null);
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
      setError('La imagen supera los 6 MB.');
      return;
    }
    setError('');
    setVoucherFile(file);
  }
  async function copiarInstrucciones() {
    const texto = `${INSTRUCCION_PAGO} · Titular: ${TITULAR_COBRO} · Monto: S/ ${MONTO_ANUAL}.00`;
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
      setError('Adjunta la foto o captura de tu voucher.');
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
      formData.append('monto', String(MONTO_ANUAL));
      formData.append('vigencia_dias', String(VIGENCIA_DIAS));
      formData.append('medio_pago', 'plin_yape_otros_bancos_banco_dale');
      formData.append('titular_cobro', TITULAR_COBRO);
      formData.append('nombre', nombre.trim());
      formData.append('whatsapp', whatsapp.trim());
      formData.append('plan', 'anual_50');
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
        monto: MONTO_ANUAL,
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
          Pago anual de <strong>S/ {resultado.monto.toFixed(2)}</strong> para{' '}
          <span className="font-mono text-emerald-400">
            {resultado.codigoRef}
          </span>
          . Avisado por Telegram para revisión.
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
        <h1 className="text-lg font-bold text-white">Pasaporte Anual</h1>
        <p className="text-xs text-slate-400">
          Vigencia de 1 año · <strong>S/ 50.00</strong>
        </p>
      </div>
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/25 p-3.5 space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-emerald-300">
            Pagos: {INSTRUCCION_PAGO}
          </span>
          <button
            type="button"
            onClick={copiarInstrucciones}
            className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
          >
            {copiado ? 'Copiado' : 'Copiar'}
          </button>
        </div>
        <p className="text-slate-200">
          Titular: <strong>{TITULAR_COBRO}</strong>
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
            Voucher (foto o captura)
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
          : `Enviar voucher (S/ ${MONTO_ANUAL}.00)`}
      </button>
    </form>
  );
}
