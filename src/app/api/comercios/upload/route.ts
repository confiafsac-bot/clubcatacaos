import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function getAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function POST(req: NextRequest) {
  const supabase = getAdmin();
  if (!supabase) {
    return NextResponse.json({ error: 'Falta SUPABASE_SERVICE_ROLE_KEY' }, { status: 500 });
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: 'FormData inválido' }, { status: 400 });
  }

  const files = formData.getAll('files').filter((f): f is File => f instanceof File);
  const carpeta = String(formData.get('carpeta') || 'galeria').replace(/[^a-zA-Z0-9_-]/g, '');

  if (files.length === 0) {
    return NextResponse.json({ error: 'No se enviaron imágenes' }, { status: 400 });
  }

  const urls: string[] = [];
  for (const file of files.slice(0, 6)) {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `${carpeta}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const { error } = await supabase.storage
      .from('comercios-media')
      .upload(path, bytes, { contentType: file.type || 'image/jpeg', upsert: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { data } = supabase.storage.from('comercios-media').getPublicUrl(path);
    urls.push(data.publicUrl);
  }

  return NextResponse.json({ ok: true, urls });
}