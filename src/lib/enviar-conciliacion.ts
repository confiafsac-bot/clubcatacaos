export type TipoConciliacion = 'socio_pase' | 'comercio_mensualidad';
export type EnviarConciliacionInput = {
  tipo: TipoConciliacion;
  referenciaId: string;
  codigoRef: string;
  monto: number;
  medioPago?: string;
  numeroOperacion?: string;
  voucherUrl?: string;
};
export async function enviarConciliacionPago(input: EnviarConciliacionInput) {
  const res = await fetch('/api/pagos/conciliar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tipo: input.tipo,
      referencia_id: input.referenciaId,
      codigo_ref: input.codigoRef,
      monto: input.monto,
      medio_pago: input.medioPago ?? 'yape_plin',
      numero_operacion: input.numeroOperacion?.trim() || null,
      voucher_url: input.voucherUrl?.trim() || null,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false as const,
      status: res.status,
      error: data?.error || 'No se pudo enviar el comprobante a conciliación.',
    };
  }
  return {
    ok: true as const,
    pago: data.pago,
    telegramEnviado: Boolean(data.telegram_enviado),
  };
}
