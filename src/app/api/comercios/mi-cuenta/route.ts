import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id')?.trim();

  if (!id) {
    return NextResponse.json(
      { error: 'Falta el id del comercio.' },
      { status: 400 }
    );
  }

  const { data: comercio, error } = await supabase
    .from('comercios')
    .select('id, nombre, categoria, direccion, horario, rango_precios, descuento_pct, estado_abierto, activo')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!comercio) {
    return NextResponse.json(
      { error: 'Comercio no encontrado.' },
      { status: 404 }
    );
  }

  return NextResponse.json({ comercio });
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const id = String(body.id ?? '').trim();

    if (!id) {
      return NextResponse.json(
        { error: 'Falta el id del comercio.' },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};

    if (typeof body.estado_abierto === 'boolean') {
      updates.estado_abierto = body.estado_abierto;
    }
    if (typeof body.horario === 'string') {
      updates.horario = body.horario.trim();
    }
    if (typeof body.rango_precios === 'string') {
      updates.rango_precios = body.rango_precios.trim();
    }
    if (body.descuento_pct !== undefined) {
      const pct = Number(body.descuento_pct);
      if (!Number.isFinite(pct) || pct < 0 || pct > 50) {
        return NextResponse.json(
          { error: 'El descuento debe estar entre 0% y 50%.' },
          { status: 400 }
        );
      }
      updates.descuento_pct = pct;
    }

    const { data: comercio, error } = await supabase
      .from('comercios')
      .update(updates)
      .eq('id', id)
      .select('id, nombre, categoria, direccion, horario, rango_precios, descuento_pct, estado_abierto, activo')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, comercio });
  } catch {
    return NextResponse.json(
      { error: 'No se pudieron guardar los cambios.' },
      { status: 400 }
    );
  }
}