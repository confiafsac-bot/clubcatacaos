import { createClient } from '@supabase/supabase-js';
import { DirectorioClient, type ComercioItem } from '@/components/DirectorioClient';

export const dynamic = 'force-dynamic';

const FALLBACK_COMERCIOS: ComercioItem[] = [
  {
    id: 'demo-chayo',
    nombre: 'Picantería La Chayo',
    rubro: 'Picanterías',
    precio_ref: 'S/ 25 - S/ 55',
    verificado: true,
    estado_pago: 'conciliado',
  },
  {
    id: 'demo-filigrana',
    nombre: 'Taller Filigrana Catacaos',
    rubro: 'Artesanía',
    precio_ref: 'S/ 30 - S/ 180',
    verificado: true,
    estado_pago: 'conciliado',
  },
];

async function cargarComercios(): Promise<ComercioItem[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) return FALLBACK_COMERCIOS;

  try {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await supabase
      .from('comercios')
      .select('id, nombre, rubro, precio_ref, verificado, estado_pago, whatsapp, imagen_url, descripcion')
      .order('nombre', { ascending: true });

    if (error || !data || data.length === 0) {
      return FALLBACK_COMERCIOS;
    }
    return data as ComercioItem[];
  } catch {
    return FALLBACK_COMERCIOS;
  }
}

export default async function HomePage() {
  const comercios = await cargarComercios();
  return <DirectorioClient comercios={comercios} />;
}