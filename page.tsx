'use client'

import { useState, useRef, useEffect } from 'react'
import { Send, Upload, FileSpreadsheet, Trash2, Zap, Settings, Download } from 'lucide-react'

// Tipos
interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  materials?: MaterialItem[]
}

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

// Componente principal
export default function Home() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [showParams, setShowParams] = useState(false)
  const [materials, setMaterials] = useState<MaterialItem[]>([])
  const [parametros, setParametros] = useState<Parametros>({
    altura_techo: 2.4,
    altura_interruptor: 1.1,
    altura_enchufe: 0.2,
    altura_enchufe_cocina: 1.1,
    factor_desperdicio: 10
  })
  
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Scroll al último mensaje
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Mensaje inicial
  useEffect(() => {
    if (messages.length === 0) {
      setMessages([{
        id: '1',
        role: 'assistant',
        content: `¡Hola! Soy **ElectroBot**, tu asistente para cotizar instalaciones eléctricas en Chile. 🔌

Puedo ayudarte de varias formas:

1. **Describe tu proyecto** en palabras y te haré las preguntas necesarias
2. **Sube un croquis** con medidas y puntos marcados
3. **Detalla los circuitos** con nomenclatura (tda-cd1, cd1-ej1, etc.)

¿Qué proyecto quieres cotizar hoy?`,
        timestamp: new Date()
      }])
    }
  }, [])

  // Enviar mensaje
  const handleSend = async () => {
    if (!input.trim() || isLoading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setIsLoading(true)

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMessage].map(m => ({
            role: m.role,
            content: m.content
          })),
          parametros
        })
      })

      const data = await response.json()

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.content,
        timestamp: new Date(),
        materials: data.materials
      }

      setMessages(prev => [...prev, assistantMessage])

      // Si hay materiales, actualizar la lista
      if (data.materials && data.materials.length > 0) {
        setMaterials(data.materials)
      }

    } catch (error) {
      console.error('Error:', error)
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Lo siento, hubo un error al procesar tu mensaje. ¿Puedes intentar de nuevo?',
        timestamp: new Date()
      }])
    } finally {
      setIsLoading(false)
    }
  }

  // Subir imagen
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Por ahora solo mostramos mensaje de que se subió
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: `[Imagen subida: ${file.name}]`,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, userMessage])

    // TODO: Implementar análisis de imagen con visión IA
    setMessages(prev => [...prev, {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: `He recibido el croquis **${file.name}**. 

Para interpretarlo correctamente, por favor indícame:
1. ¿Cuáles son las dimensiones generales del plano?
2. ¿Qué nomenclatura usaste para los puntos? (ej: cd=caja derivación, l=luminaria)
3. Describe los tramos que quieres cotizar (ej: tda-cd1, cd1-l1)`,
      timestamp: new Date()
    }])
  }

  // Exportar a Excel
  const handleExport = async () => {
    if (materials.length === 0) {
      alert('No hay materiales para exportar. Primero genera una cotización.')
      return
    }

    try {
      const response = await fetch('/api/exportar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ materials, parametros })
      })

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `cotizacion_${new Date().toISOString().split('T')[0]}.xlsx`
      a.click()
    } catch (error) {
      console.error('Error exportando:', error)
      alert('Error al exportar. Intenta de nuevo.')
    }
  }

  // Limpiar conversación
  const handleClear = () => {
    if (confirm('¿Seguro que quieres borrar la conversación?')) {
      setMessages([])
      setMaterials([])
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar izquierdo - Parámetros */}
      <aside className={`${showParams ? 'w-72' : 'w-0'} transition-all duration-300 bg-white border-r border-gray-200 overflow-hidden`}>
        <div className="p-4 w-72">
          <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <Settings size={18} />
            Parámetros
          </h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1">Altura techo (m)</label>
              <input
                type="number"
                step="0.1"
                value={parametros.altura_techo}
                onChange={e => setParametros({...parametros, altura_techo: parseFloat(e.target.value)})}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
              />
            </div>
            
            <div>
              <label className="block text-sm text-gray-600 mb-1">Altura interruptores (m)</label>
              <input
                type="number"
                step="0.1"
                value={parametros.altura_interruptor}
                onChange={e => setParametros({...parametros, altura_interruptor: parseFloat(e.target.value)})}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
              />
            </div>
            
            <div>
              <label className="block text-sm text-gray-600 mb-1">Altura enchufes (m)</label>
              <input
                type="number"
                step="0.1"
                value={parametros.altura_enchufe}
                onChange={e => setParametros({...parametros, altura_enchufe: parseFloat(e.target.value)})}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
              />
            </div>
            
            <div>
              <label className="block text-sm text-gray-600 mb-1">Altura enchufes cocina (m)</label>
              <input
                type="number"
                step="0.1"
                value={parametros.altura_enchufe_cocina}
                onChange={e => setParametros({...parametros, altura_enchufe_cocina: parseFloat(e.target.value)})}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
              />
            </div>
            
            <div>
              <label className="block text-sm text-gray-600 mb-1">Factor desperdicio (%)</label>
              <input
                type="number"
                value={parametros.factor_desperdicio}
                onChange={e => setParametros({...parametros, factor_desperdicio: parseInt(e.target.value)})}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          
          <div className="mt-6 p-3 bg-blue-50 rounded-lg text-sm text-blue-800">
            <strong>Norma RIC Chile:</strong><br/>
            • Interruptores: 110cm<br/>
            • Enchufes: 20cm<br/>
            • Diferencial: 30mA obligatorio
          </div>
        </div>
      </aside>

      {/* Contenido principal */}
      <main className="flex-1 flex flex-col h-screen">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowParams(!showParams)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title="Parámetros"
            >
              <Settings size={20} className="text-gray-600" />
            </button>
            <div className="flex items-center gap-2">
              <Zap className="text-electric-600" size={24} />
              <h1 className="font-semibold text-gray-800">Cotizador Eléctrico</h1>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              disabled={materials.length === 0}
              className="btn-secondary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download size={18} />
              Exportar Excel
            </button>
            <button
              onClick={handleClear}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-600"
              title="Limpiar"
            >
              <Trash2 size={20} />
            </button>
          </div>
        </header>

        {/* Área de chat */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map(message => (
            <div
              key={message.id}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-2xl ${message.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-assistant'}`}>
                <div className="prose-chat whitespace-pre-wrap">
                  {message.content.split('**').map((part, i) => 
                    i % 2 === 0 ? part : <strong key={i}>{part}</strong>
                  )}
                </div>
                
                {/* Tabla de materiales si existe */}
                {message.materials && message.materials.length > 0 && (
                  <div className="mt-4 overflow-x-auto">
                    <table className="table-materials">
                      <thead>
                        <tr>
                          <th>Categoría</th>
                          <th>Producto</th>
                          <th>Cantidad</th>
                          <th>Unidad</th>
                          {message.materials[0].precio_unitario && <th>P.Unit</th>}
                          {message.materials[0].precio_total && <th>Total</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {message.materials.map((item, idx) => (
                          <tr key={idx}>
                            <td>{item.categoria}</td>
                            <td>{item.producto}</td>
                            <td className="text-right">{item.cantidad}</td>
                            <td>{item.unidad}</td>
                            {item.precio_unitario && <td className="text-right">${item.precio_unitario.toLocaleString()}</td>}
                            {item.precio_total && <td className="text-right">${item.precio_total.toLocaleString()}</td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ))}
          
          {/* Indicador de carga */}
          {isLoading && (
            <div className="flex justify-start">
              <div className="chat-bubble-assistant">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-electric-500 rounded-full animate-bounce" style={{animationDelay: '0ms'}}></div>
                  <div className="w-2 h-2 bg-electric-500 rounded-full animate-bounce" style={{animationDelay: '150ms'}}></div>
                  <div className="w-2 h-2 bg-electric-500 rounded-full animate-bounce" style={{animationDelay: '300ms'}}></div>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Input área */}
        <div className="border-t border-gray-200 bg-white p-4">
          <div className="max-w-4xl mx-auto flex items-end gap-2">
            {/* Botón subir imagen */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-3 hover:bg-gray-100 rounded-lg transition-colors text-gray-600"
              title="Subir croquis"
            >
              <Upload size={20} />
            </button>
            
            {/* Input de texto */}
            <div className="flex-1 relative">
              <textarea
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    handleSend()
                  }
                }}
                placeholder="Describe tu proyecto o los tramos a cotizar..."
                rows={1}
                className="w-full border border-gray-300 rounded-xl px-4 py-3 pr-12 resize-none focus:ring-2 focus:ring-electric-500"
                style={{ minHeight: '48px', maxHeight: '200px' }}
              />
            </div>
            
            {/* Botón enviar */}
            <button
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              className="btn-primary p-3 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send size={20} />
            </button>
          </div>
          
          <p className="text-center text-xs text-gray-400 mt-2">
            Shift + Enter para nueva línea • Normativa RIC Chile
          </p>
        </div>
      </main>

      {/* Sidebar derecho - Materiales */}
      {materials.length > 0 && (
        <aside className="w-80 bg-white border-l border-gray-200 overflow-y-auto">
          <div className="p-4">
            <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <FileSpreadsheet size={18} />
              Lista de Materiales
            </h2>
            
            <div className="space-y-3">
              {materials.map((item, idx) => (
                <div key={idx} className="p-3 bg-gray-50 rounded-lg">
                  <div className="text-xs text-gray-500 mb-1">{item.categoria}</div>
                  <div className="font-medium text-gray-800">{item.producto}</div>
                  <div className="flex justify-between mt-1 text-sm">
                    <span className="text-gray-600">{item.cantidad} {item.unidad}</span>
                    {item.precio_total && (
                      <span className="font-medium text-electric-600">
                        ${item.precio_total.toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
            
            {/* Total */}
            {materials.some(m => m.precio_total) && (
              <div className="mt-4 pt-4 border-t border-gray-200">
                <div className="flex justify-between font-semibold">
                  <span>Total:</span>
                  <span className="text-electric-600">
                    ${materials.reduce((sum, m) => sum + (m.precio_total || 0), 0).toLocaleString()}
                  </span>
                </div>
              </div>
            )}
            
            <button
              onClick={handleExport}
              className="w-full btn-primary mt-4 flex items-center justify-center gap-2"
            >
              <Download size={18} />
              Exportar a Excel
            </button>
          </div>
        </aside>
      )}
    </div>
  )
}
