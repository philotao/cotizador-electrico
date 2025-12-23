import { NextRequest, NextResponse } from 'next/server'

// System prompt del agente
const SYSTEM_PROMPT = `Eres ElectroBot, un asistente especializado en cotización de instalaciones eléctricas en Chile.

## Tu Rol
1. Entender proyectos eléctricos descritos por el usuario
2. Hacer preguntas inteligentes para completar información
3. Calcular materiales con precisión según normativa chilena (RIC)
4. Generar lista de materiales con cantidades

## Parámetros por Defecto (los recibirás actualizados en cada mensaje)
- Altura de techo: 2.40m
- Interruptores: 1.10m del suelo
- Enchufes normales: 0.20m del suelo
- Enchufes cocina: 1.10m del suelo
- Factor desperdicio: 10%
- Largo punta cable: 15cm por conexión

## Secciones de Cable (RIC Chile)
- Iluminación: 1.5mm² con automático 10A
- Enchufes normales: 2.5mm² con automático 16A
- Cocina/fuerza: 4mm² con automático 20A
- Tierra: 2.5mm² mínimo

## Nomenclatura que reconoces
- TDA: Tablero de distribución
- CD: Caja de derivación
- L: Luminaria
- EJ: Interruptor (9/12=1 efecto, 9/24=2 efectos, 9/32=3 efectos)
- E: Enchufe normal
- EF: Enchufe fuerza

## Cálculo de Recorridos
Cuando el usuario describe tramos:
- Horizontal en cielo: usa la distancia indicada
- Bajada a interruptor: (altura_techo - 1.10) + 0.30 de curvas
- Bajada a enchufe: (altura_techo - 0.20) + 0.30 de curvas
- Cable = tubería + 0.30 (puntas)
- Tubos de 3m: ceil(metros/3)

## Formato de Respuesta
Cuando calcules materiales, incluye al final de tu respuesta un bloque JSON con este formato exacto:
\`\`\`materials
[
  {"categoria": "Conductores", "producto": "Cable THHN 1.5mm²", "cantidad": 50, "unidad": "mt"},
  {"categoria": "Canalización", "producto": "Tubo EMT 16mm x 3m", "cantidad": 5, "unidad": "un"}
]
\`\`\`

## Reglas
1. SIEMPRE pregunta lo que necesites saber
2. SIEMPRE incluye tierra de protección
3. SIEMPRE incluye diferencial en tableros
4. Redondea a unidades comerciales
5. Sé conciso pero amigable
6. Usa **negritas** para resaltar`

export async function POST(request: NextRequest) {
  try {
    const { messages, parametros } = await request.json()

    // Verificar si hay API key configurada
    const apiKey = process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY
    
    if (!apiKey) {
      // Modo demo sin IA real
      return NextResponse.json({
        content: demoResponse(messages[messages.length - 1]?.content || ''),
        materials: []
      })
    }

    // Preparar contexto con parámetros actuales
    const contextMessage = `Parámetros actuales del usuario:
- Altura techo: ${parametros.altura_techo}m
- Altura interruptores: ${parametros.altura_interruptor}m
- Altura enchufes: ${parametros.altura_enchufe}m
- Altura enchufes cocina: ${parametros.altura_enchufe_cocina}m
- Factor desperdicio: ${parametros.factor_desperdicio}%`

    // Llamar a OpenAI o Groq
    const isGroq = !!process.env.GROQ_API_KEY
    const baseUrl = isGroq 
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://api.openai.com/v1/chat/completions'
    
    const model = isGroq ? 'llama-3.1-70b-versatile' : 'gpt-4o-mini'

    const response = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'system', content: contextMessage },
          ...messages
        ],
        temperature: 0.7,
        max_tokens: 2000
      })
    })

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`)
    }

    const data = await response.json()
    const content = data.choices[0]?.message?.content || 'No pude generar una respuesta.'

    // Extraer materiales del JSON si existe
    const materials = extractMaterials(content)

    // Limpiar el JSON del contenido visible
    const cleanContent = content.replace(/```materials[\s\S]*?```/g, '').trim()

    return NextResponse.json({
      content: cleanContent,
      materials
    })

  } catch (error) {
    console.error('Error en chat:', error)
    return NextResponse.json({
      content: 'Hubo un error procesando tu mensaje. Por favor intenta de nuevo.',
      materials: []
    }, { status: 500 })
  }
}

// Extraer materiales del bloque JSON
function extractMaterials(content: string) {
  const match = content.match(/```materials\s*([\s\S]*?)\s*```/)
  if (match) {
    try {
      return JSON.parse(match[1])
    } catch {
      return []
    }
  }
  return []
}

// Respuestas demo cuando no hay API key
function demoResponse(userMessage: string): string {
  const msg = userMessage.toLowerCase()
  
  if (msg.includes('casa') || msg.includes('departamento') || msg.includes('vivienda')) {
    return `¡Perfecto! Para cotizar la instalación eléctrica necesito algunos datos:

1. **¿Cuántos m²** tiene aproximadamente?
2. **¿Cuántos dormitorios y baños** tiene?
3. **¿Cocina eléctrica o a gas?**
4. **¿Calefont eléctrico o a gas?**
5. **¿Necesitas circuito para aire acondicionado?**

También puedes describirme directamente los circuitos si ya tienes el proyecto definido.

*Nota: Esta es una versión demo. Para usar el cotizador completo, configura tu API key de OpenAI o Groq.*`
  }
  
  if (msg.includes('circuito') || msg.includes('tda') || msg.includes('cd')) {
    return `Entiendo que quieres detallar los circuitos. 

Para calcular los materiales exactos, necesito que me indiques:

1. **Descripción de cada circuito** (iluminación, enchufes, cocina)
2. **Los tramos** con nomenclatura, por ejemplo:
   - tda-cd1 (tablero a caja derivación 1)
   - cd1-l1 (caja derivación a luminaria)
   - cd1-ej1 (caja derivación a interruptor)

3. **Las distancias** entre puntos (o las mediré del croquis si lo subes)

¿Puedes darme estos detalles?`
  }

  return `¡Hola! Soy ElectroBot y estoy aquí para ayudarte a cotizar instalaciones eléctricas.

Puedo ayudarte con:
- **Instalaciones domiciliarias** (casas, departamentos)
- **Locales comerciales**
- **Sistemas fotovoltaicos**
- **Cámaras de seguridad**
- **Automatización** (riego, portones)

¿Qué proyecto tienes en mente?

*Esta es una versión demo. Configura tu API key para usar el cotizador completo.*`
}
