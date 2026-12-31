import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const TIPOS_PERMITIDOS = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function resolverDestino(tipoRaw: string): {
  bucket: 'comercios-media' | 'vouchers';
  carpeta: string;
} {
  const tipo = tipoRaw.trim().toLowerCase();
  if (tipo === 'voucher' || tipo === 'voucher_pase') {
    return { bucket: 'vouchers', carpeta: 'vouchers' };
  }
  if (tipo === 'logo') {
    return { bucket: 'comercios-media', carpeta: 'logos' };
  }
  if (tipo === 'beneficio') {
    return { bucket: 'comercios-media', carpeta: 'beneficios' };
  }
  return { bucket: 'comercios-media', carpeta: 'portadas' };
}

export async function POST(req: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Falta configurar Supabase en el servidor.' },
      { status: 500 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const tipo = String(formData.get('tipo') ?? 'portada');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'No se recibió ningún archivo.' },
        { status: 400 }
      );
    }

    if (!TIPOS_PERMITIDOS.has(file.type)) {
      return NextResponse.json(
        { error: 'Solo se permiten imágenes JPG, PNG o WebP.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'La imagen supera el límite de 4 MB.' },
        { status: 400 }
      );
    }

    const ext =
      file.type === 'image/png'
        ? 'png'
        : file.type === 'image/webp'
          ? 'webp'
          : 'jpg';

    const { bucket, carpeta } = resolverDestino(tipo);
    const ruta = `${carpeta}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(ruta, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: uploadError.message },
        { status: 500 }
      );
    }

    const { data } = supabase.storage
      .from(bucket)
      .getPublicUrl(ruta);

    return NextResponse.json({
      ok: true,
      bucket,
      path: ruta,
      url: data.publicUrl,
    });
  } catch {
    return NextResponse.json(
      { error: 'No se pudo subir la imagen.' },
      { status: 500 }
    );
  }
}