import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const TIPOS_PERMITIDOS = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const tipo = String(formData.get('tipo') ?? 'portada'); // 'logo' | 'portada'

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

    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const carpeta = tipo === 'logo' ? 'logos' : 'portadas';
    const ruta = `${carpeta}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from('comercios-media')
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
      .from('comercios-media')
      .getPublicUrl(ruta);

    return NextResponse.json({
      ok: true,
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