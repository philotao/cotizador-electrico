import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Tipos para TypeScript
export interface Producto {
  id: string
  sku: string
  nombre: string
  descripcion: string
  categoria: string
  unidad: string
  marca?: string
  mejor_precio?: number
  mejor_proveedor?: string
}

export interface Proveedor {
  id: string
  nombre: string
  tipo: 'online' | 'manual'
  url_base?: string
}

export interface Precio {
  id: string
  producto_id: string
  proveedor_id: string
  precio: number
  url_producto?: string
  disponible: boolean
  actualizado_at: string
}

export interface Cotizacion {
  id: string
  numero: number
  cliente_nombre?: string
  proyecto_descripcion?: string
  subtotal: number
  iva: number
  total: number
  estado: 'borrador' | 'enviada' | 'aprobada' | 'rechazada'
  created_at: string
}

export interface CotizacionItem {
  id: string
  cotizacion_id: string
  producto_id?: string
  descripcion: string
  categoria?: string
  cantidad: number
  unidad: string
  precio_unitario: number
  precio_total: number
  proveedor_id?: string
}

// Funciones de utilidad
export async function buscarProductos(termino: string): Promise<Producto[]> {
  const { data, error } = await supabase
    .from('productos_con_precio')
    .select('*')
    .ilike('nombre', `%${termino}%`)
    .limit(20)
  
  if (error) throw error
  return data || []
}

export async function obtenerPreciosProducto(productoId: string) {
  const { data, error } = await supabase
    .from('precios')
    .select(`
      *,
      proveedores (nombre, url_base)
    `)
    .eq('producto_id', productoId)
    .eq('disponible', true)
    .order('precio', { ascending: true })
  
  if (error) throw error
  return data || []
}

export async function guardarCotizacion(cotizacion: Partial<Cotizacion>, items: Partial<CotizacionItem>[]) {
  // Insertar cotización
  const { data: cotizacionData, error: cotizacionError } = await supabase
    .from('cotizaciones')
    .insert(cotizacion)
    .select()
    .single()
  
  if (cotizacionError) throw cotizacionError
  
  // Insertar items
  const itemsConCotizacion = items.map(item => ({
    ...item,
    cotizacion_id: cotizacionData.id
  }))
  
  const { error: itemsError } = await supabase
    .from('cotizacion_items')
    .insert(itemsConCotizacion)
  
  if (itemsError) throw itemsError
  
  return cotizacionData
}

export async function obtenerParametros() {
  const { data, error } = await supabase
    .from('parametros_instalacion')
    .select('*')
  
  if (error) throw error
  
  // Convertir a objeto clave-valor
  const params: Record<string, number> = {}
  data?.forEach(p => {
    params[p.clave] = p.valor
  })
  
  return params
}
