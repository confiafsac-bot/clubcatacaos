export type NivelComercial = 'basico' | 'destacado' | 'patrocinador';
export type AreaClub =
  | 'beneficios'
  | 'social'
  | 'cultura'
  | 'deporte'
  | 'empresarial'
  | 'turismo';

export type ComercioDirectorio = {
  id: string;
  nombre: string;
  rubro?: string | null;
  area_principal?: AreaClub | string | null;
  nivel_comercial?: NivelComercial | string | null;
  es_destacado?: boolean | null;
  verificado?: boolean | null;
  descuento_pct?: number | null;
  direccion?: string | null;
  logo_url?: string | null;
  banner_url?: string | null;
};

export function normalizarNivelComercial(
  comercio: Pick<ComercioDirectorio, 'nivel_comercial' | 'es_destacado'>
): NivelComercial {
  const raw = String(comercio.nivel_comercial ?? '').trim().toLowerCase();
  if (raw === 'patrocinador') return 'patrocinador';
  if (raw === 'destacado') return 'destacado';
  if (raw === 'basico') return 'basico';
  return comercio.es_destacado ? 'destacado' : 'basico';
}

export function pesoNivelComercial(nivel: NivelComercial): number {
  if (nivel === 'patrocinador') return 3;
  if (nivel === 'destacado') return 2;
  return 1;
}

export function ordenarComerciosDirectorio(
  items: ComercioDirectorio[]
): ComercioDirectorio[] {
  return [...items].sort((a, b) => {
    const pesoDiff =
      pesoNivelComercial(normalizarNivelComercial(b)) -
      pesoNivelComercial(normalizarNivelComercial(a));
    if (pesoDiff !== 0) return pesoDiff;

    const verDiff = Number(Boolean(b.verificado)) - Number(Boolean(a.verificado));
    if (verDiff !== 0) return verDiff;

    return a.nombre.localeCompare(b.nombre, 'es');
  });
}