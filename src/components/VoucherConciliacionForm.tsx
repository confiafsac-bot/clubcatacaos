'use client';
import { useState } from 'react';
import {
  enviarConciliacionPago,
  type TipoConciliacion,
} from '@/lib/enviar-conciliacion';
export function VoucherConciliacionForm({
  tipo,
  referenciaId,
  codigoRef,
  montoPorDefecto,
  onRegistrado,
}: {
  tipo: TipoConciliacion;
  referenciaId: string;
  codigoRef: string;
  montoPorDefecto: number;
  onRegistrado?: (estado: string) => void;
}) {
  const [medioPago, setMedioPago] = useState('yape');
  const [numeroOperacion, setNumeroOperacion] = useState('');
  const [voucherUrl, setVoucherUrl] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [estadoMsg, setEstadoMsg] = useState<{
    tipo: 'ok' | 'err';
    texto: string;
  } | null>(null);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEstadoMsg(null);
    if (!numeroOperacion.trim() && !voucherUrl.trim()) {
      setEstadoMsg({
        tipo: 'err',
        texto: 'Ingresa el número de operación o el enlace del voucher.',
      });
      return;
    }
    setEnviando(true);
    try {
      const res = await enviarConciliacionPago({
        tipo,
        referenciaId,
        codigoRef,
        monto: montoPorDefecto,
        medioPago,
        numeroOperacion,
        voucherUrl,
      });
      if (!res.ok) {
        setEstadoMsg({ tipo: 'err', texto: res.error });
        return;
      }
      setEstadoMsg({
        tipo: 'ok',
        texto: res.telegramEnviado
          ? `Voucher registrado (pendiente_conciliacion). Alerta enviada a Telegram para ${codigoRef}.`
          : `Voucher registrado (pendiente_conciliacion). Revisa la configuración de Telegram en el servidor.`,
      });
      onRegistrado?.('pendiente_conciliacion');
    } finally {
      setEnviando(false);
    }
  };
  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-4"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">
          Enviar comprobante · S/ {montoPorDefecto.toFixed(2)}
        </h3>
        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
          {codigoRef}
        </span>
      </div>
      {estadoMsg && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs ${
            estadoMsg.tipo === 'ok'
              ? 'border-teal-500/40 bg-teal-950/50 text-teal-200'
              : 'border-rose-500/40 bg-rose-950/60 text-rose-200'
          }`}
        >
          {estadoMsg.texto}
        </div>
      )}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <select
          value={medioPago}
          onChange={(e) => setMedioPago(e.target.value)}
          className="rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-xs text-white"
        >
          <option value="yape">Yape</option>
          <option value="plin">Plin</option>
          <option value="transferencia">Transferencia</option>
        </select>
        <input
          value={numeroOperacion}
          onChange={(e) => setNumeroOperacion(e.target.value)}
          placeholder="N° de operación"
          className="rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-xs text-white outline-none focus:border-teal-400"
        />
      </div>
      <input
        type="url"
        value={voucherUrl}
        onChange={(e) => setVoucherUrl(e.target.value)}
        placeholder="URL del comprobante (opcional si pusiste N° operación)"
        className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-xs text-white outline-none focus:border-teal-400"
      />
      <button
        type="submit"
        disabled={enviando}
        className="w-full rounded-xl bg-teal-400 py-2.5 text-xs font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
      >
        {enviando ? 'Enviando a conciliación...' : 'Notificar pago a Telegram'}
      </button>
    </form>
  );
}
