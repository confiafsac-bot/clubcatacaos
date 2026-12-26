import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) {
    return NextResponse.json({ comercios: [] });
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase
    .from('comercios')
    .select('id, nombre, rubro')
    .order('nombre', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message, comercios: [] }, { status: 500 });
  }

  return NextResponse.json({ comercios: data ?? [] });
}