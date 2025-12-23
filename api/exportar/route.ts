import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'

interface MaterialItem {
  categoria: string
  producto: string
  cantidad: number
  unidad: string
  precio_unitario?: number
  precio_total?: number
  proveedor?: string
}

interface Parametros {
  altura_techo: number
  altura_interruptor: number
  altura_enchufe: number
  altura_enchufe_cocina: number
  factor_desperdicio: number
}

export async function POST(request: NextRequest) {
  try {
    const { materials, parametros } = await request.json() as {
      materials: MaterialItem[]
      parametros: Parametros
    }

    // Crear workbook
    const wb = XLSX.utils.book_new()

    // Hoja 1: Resumen
    const resumenData = [
      ['COTIZACIÓN ELÉCTRICA'],
      [''],
      ['Fecha:', new Date().toLocaleDateString('es-CL')],
      [''],
      ['PARÁMETROS UTILIZADOS'],
      ['Altura techo:', `${parametros.altura_techo} m`],
      ['Altura interruptores:', `${parametros.altura_interruptor} m`],
      ['Altura enchufes:', `${parametros.altura_enchufe} m`],
      ['Altura enchufes cocina:', `${parametros.altura_enchufe_cocina} m`],
      ['Factor desperdicio:', `${parametros.factor_desperdicio}%`],
      [''],
      ['RESUMEN'],
      ['Total items:', materials.length],
      ['Total materiales:', materials.reduce((sum, m) => sum + (m.precio_total || 0), 0)]
    ]
    
    const wsResumen = XLSX.utils.aoa_to_sheet(resumenData)
    
    // Ajustar anchos de columna
    wsResumen['!cols'] = [
      { wch: 25 },
      { wch: 20 }
    ]
    
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen')

    // Hoja 2: Detalle de materiales
    const headers = ['Categoría', 'Producto', 'Cantidad', 'Unidad']
    if (materials.some(m => m.precio_unitario)) {
      headers.push('P. Unitario', 'Total', 'Proveedor')
    }

    const detalleData = [
      headers,
      ...materials.map(m => {
        const row = [m.categoria, m.producto, m.cantidad, m.unidad]
        if (m.precio_unitario) {
          row.push(m.precio_unitario, m.precio_total || 0, m.proveedor || '')
        }
        return row
      })
    ]

    // Agregar fila de total si hay precios
    if (materials.some(m => m.precio_total)) {
      const total = materials.reduce((sum, m) => sum + (m.precio_total || 0), 0)
      const totalRow = ['', '', '', 'TOTAL:', '', total, '']
      detalleData.push(totalRow)
    }

    const wsDetalle = XLSX.utils.aoa_to_sheet(detalleData)
    
    // Ajustar anchos
    wsDetalle['!cols'] = [
      { wch: 15 },  // Categoría
      { wch: 35 },  // Producto
      { wch: 10 },  // Cantidad
      { wch: 8 },   // Unidad
      { wch: 12 },  // P. Unitario
      { wch: 12 },  // Total
      { wch: 15 }   // Proveedor
    ]
    
    XLSX.utils.book_append_sheet(wb, wsDetalle, 'Materiales')

    // Hoja 3: Por categoría
    const categorias = [...new Set(materials.map(m => m.categoria))]
    const porCategoriaData = [
      ['RESUMEN POR CATEGORÍA'],
      [''],
      ['Categoría', 'Cantidad Items', 'Total']
    ]

    categorias.forEach(cat => {
      const items = materials.filter(m => m.categoria === cat)
      const total = items.reduce((sum, m) => sum + (m.precio_total || 0), 0)
      porCategoriaData.push([cat, items.length, total])
    })

    const wsCategorias = XLSX.utils.aoa_to_sheet(porCategoriaData)
    wsCategorias['!cols'] = [
      { wch: 20 },
      { wch: 15 },
      { wch: 15 }
    ]
    
    XLSX.utils.book_append_sheet(wb, wsCategorias, 'Por Categoría')

    // Generar buffer
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })

    // Retornar como archivo
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="cotizacion_${new Date().toISOString().split('T')[0]}.xlsx"`
      }
    })

  } catch (error) {
    console.error('Error exportando:', error)
    return NextResponse.json({ error: 'Error al exportar' }, { status: 500 })
  }
}
