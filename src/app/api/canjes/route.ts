import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const codigo = searchParams.get("codigo")?.trim().toUpperCase();
  const comercioId = searchParams.get("comercio_id")?.trim();

  // 1) Validación de un pase específico por código QR / Identicard
  if (codigo) {
    const { data: pase, error } = await supabase
      .from("pases_qr")
      .select("id, codigo, nombre_titular, origen, estado, descuento_pct, created_at")
      .eq("codigo", codigo)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!pase) {
      return NextResponse.json(
        { error: "Código Identicard no encontrado." },
        { status: 404 }
      );
    }

    return NextResponse.json({ pase });
  }

  // 2) Historial + métricas del mes
  let query = supabase
    .from("canjes")
    .select("id, codigo_pase, nombre_titular, monto_bruto, descuento_pct, descuento_monto, monto_neto, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  if (comercioId) {
    query = query.eq("comercio_id", comercioId);
  }

  const { data: historial, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const ahora = new Date();
  const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1).toISOString();
  const redencionesMes = (historial ?? []).filter(
    (c) => c.created_at >= inicioMes
  ).length;

  return NextResponse.json({
    historial: historial ?? [],
    kpis: {
      redencionesMes,
    },
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const codigo = String(body.codigo ?? "").trim().toUpperCase();
    const comercioId = body.comercio_id ? String(body.comercio_id) : null;
    const montoBruto = Number(body.monto_bruto);
    const aplicarDescuento = Boolean(body.aplicar_descuento);

    if (!codigo || !Number.isFinite(montoBruto) || montoBruto <= 0) {
      return NextResponse.json(
        { error: "Código o monto inválido." },
        { status: 400 }
      );
    }

    // Verificar pase en servidor
    const { data: pase, error: paseError } = await supabase
      .from("pases_qr")
      .select("id, codigo, nombre_titular, estado, descuento_pct")
      .eq("codigo", codigo)
      .maybeSingle();

    if (paseError || !pase) {
      return NextResponse.json(
        { error: "El pase no existe o no pudo verificarse." },
        { status: 404 }
      );
    }

    if (pase.estado !== "activo") {
      return NextResponse.json(
        { error: `El pase no está activo (estado: ${pase.estado}).` },
        { status: 409 }
      );
    }

    const descuentoPct = aplicarDescuento ? Number(pase.descuento_pct ?? 10) : 0;
    const descuentoMonto = Number(((montoBruto * descuentoPct) / 100).toFixed(2));
    const montoNeto = Number((montoBruto - descuentoMonto).toFixed(2));

    const { data: canje, error: insertError } = await supabase
      .from("canjes")
      .insert({
        pase_id: pase.id,
        comercio_id: comercioId,
        codigo_pase: pase.codigo,
        nombre_titular: pase.nombre_titular,
        monto_bruto: montoBruto,
        descuento_pct: descuentoPct,
        descuento_monto: descuentoMonto,
        monto_neto: montoNeto,
      })
      .select()
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, canje }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "No se pudo procesar la redención." },
      { status: 400 }
    );
  }
}