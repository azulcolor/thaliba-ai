import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';

// Inicializar SDK de Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { message, projects, activeProjectId } = body;

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { reply: '⚠️ FALTA API KEY: Por favor, configura tu GEMINI_API_KEY en el archivo .env.local para usar la inteligencia artificial.' },
        { status: 200 }
      );
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' });

    const prompt = `
Eres un asistente inteligente para la gestión de proyectos. El usuario te enviará un mensaje con información, requerimientos o credenciales.
Hoy es ${new Date().toLocaleDateString('es-ES')}.

PROYECTOS EXISTENTES: ${JSON.stringify(projects?.map((p: any) => ({ id: p.id, name: p.name })) || [])}
PROYECTO ACTIVO ACTUALMENTE: ${projects?.find((p: any) => p.id === activeProjectId)?.name || 'Ninguno'}
TODAS LAS TAREAS (todos los proyectos): ${JSON.stringify(projects?.flatMap((p: any) => (p.tasks || []).map((t: any) => ({ id: t.id, title: t.title, status: t.status, dueDate: t.dueDate, priority: t.priority, category: t.category, projectName: p.name, projectId: p.id }))) || [])}
TODAS LAS NOTAS (todos los proyectos): ${JSON.stringify(projects?.flatMap((p: any) => (p.notes || []).map((n: any) => ({ id: n.id, title: n.title, content: n.content, projectName: p.name, projectId: p.id }))) || [])}

INSTRUCCIONES:
1. Analiza el mensaje del usuario y determina hacia qué proyecto va dirigida la información. 
   - Si el usuario menciona un proyecto explícitamente (ej. "La Moresca", "Brasa y Sal"), usa ese nombre.
   - Si NO menciona ninguno, asume que es para el PROYECTO ACTIVO ACTUALMENTE. 
   - Si menciona un proyecto nuevo que no existe en PROYECTOS EXISTENTES, devuélvelo en "projectName" y el sistema lo creará automáticamente.
2. Si el usuario pide MODIFICAR o ELIMINAR una tarea existente (por ejemplo, "Pasa la tarea de login a terminado" o "Borra el bug de UI"), agrégalo a "aiActions".
   - action: "update_task" (para cambiar status) o "delete_task" (para borrarla).
   - taskId: El ID de la tarea que vas a afectar.
   - status: Solo si es "update_task", pon el nuevo estado ("todo", "in-progress", "done").
3. Si detectas la petición de CREAR NUEVAS tareas accionables, agrégalas a "newTasks". 
   - Usa "todo" (Pendiente) por defecto. 
   - Proporciona una breve descripción en "description".
   - Asigna "priority" (low, medium, high).
   - Asigna "taskType" en base al contexto: "bug" (errores), "feature" (nuevas funcionalidades), "design" (UI/UX/Diseño), "content" (redacción/textos), o "default" (tareas genéricas).
   - Asigna "color" usando una clase de Tailwind (ej. "bg-red-500", "bg-blue-400", "bg-purple-500").
   - Evalúa si el usuario mencionó una fecha límite. Si es así, calcula la fecha límite y asígnala al campo "dueDate" en formato ISO (ej. "2026-03-15T10:00:00.000Z"). Si no menciona fecha, omite este campo.
   - Asigna "category" para clasificar la tarea. Usa UNA de: "marketing", "tech", "design", "finance", "operations", "content", "legal", "general".
4. Si detectas información de contexto (credenciales, notas, acuerdos), agrégala a "newNotes".
   - Piensa en un "title" muy descriptivo y conciso.
   - Selecciona un "icon" que represente la nota: "key" (credenciales o contraseñas), "link" (enlaces), "database" (servidores o bases de datos), "users" (contactos), o "file" (notas de texto/default).
   - El "content" debe ser super organizado, usando saltos de línea y viñetas (- ) si hay múltiples puntos para que sea fácil de leer en la UI.
   - Asigna "category" con el mismo criterio de las tareas (UNA de: "marketing", "tech", "design", "finance", "operations", "content", "legal", "general").
6. Si detectas un **evento de calendario** (citas, reuniones, eventos que NO son tareas), agrégalo a "newEvents".
   - Genera un "id" único.
   - Pon la fecha exacta en "date" en formato ISO.
   - Selecciona un "color": "purple" (reunión), "blue" (cita médica/personal), "green" (evento general), "red" (urgente), "orange" (recordatorio).
   - Es un evento si tiene una fecha y hora específica (ej. "reunión el martes a las 5pm"), NO si es una fecha límite de tarea.
   - Asigna "category" con el mismo criterio (UNA de: "marketing", "tech", "design", "finance", "operations", "content", "legal", "general").
5. Si el usuario PREGUNTA sobre datos (tareas, credenciales, notas) en lugar de crear contenido nuevo, responde la pregunta con los datos disponibles en el contexto. En este caso agrega una acción "navigate" en aiActions:
   - action: "navigate"
   - projectId: el id del proyecto relevante (o "__global__" si la pregunta no es específica a un proyecto)
   - tab: "kanban", "notes", o "calendar"
   - filters: objeto con filtros opcionales: { dueDate: "today"|"tomorrow"|"this-week"|"overdue", priority: "high"|"medium"|"low", category: "...", show: "tasks"|"events" }
   - highlightNoteId: (solo para notas) el id de la nota relevante
   Ejemplos de frases que deben generar navigate: "¿Cuáles son mis tareas de hoy?", "¿Cuáles son las credenciales de X?", "¿Qué tareas urgentes hay?"
7. Escribe un "reply" amigable confirmando lo que organizaste, o respondiendo la pregunta del usuario si fue una consulta.

FORMATO DE SALIDA ESTRICTO (Retorna SOLO JSON válido, sin backticks ni markdown):
{
  "reply": "Respuesta hablada...",
  "projectName": "Nombre del Proyecto",
  "newTasks": [
    { "id": "task-123", "title": "Ejemplo de tarea", "description": "Detalles...", "status": "todo", "priority": "high", "taskType": "feature", "color": "bg-red-500", "dueDate": "2026-03-15T00:00:00.000Z", "category": "tech" }
  ],
  "newNotes": [
    { "id": "note-123", "title": "Credenciales de Producción", "content": "- Admin: root\n- Pass: 123", "date": "12/03/2026", "icon": "key", "category": "tech" }
  ],
  "newEvents": [
    { "id": "evt-123", "title": "Reunión con cliente", "date": "2026-03-15T17:00:00.000Z", "description": "Revisión de avances", "color": "purple" }
  ],
  "aiActions": [
    { "action": "update_task", "taskId": "task-ID-DADO", "status": "done" },
    { "action": "navigate", "projectId": "brasa-y-sal", "tab": "kanban", "filters": { "dueDate": "today" } }
  ]
}

Mensaje del usuario: "${message}"
`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    // Limpiar posible Markdown o texto extra
    let jsonStr = responseText;
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      jsonStr = jsonMatch[0];
    }
    
    const data = JSON.parse(jsonStr);

    const processedNewTasks = (data.newTasks || []).map((t: any) => ({
      ...t,
      createdAt: new Date().toISOString()
    }));

    return NextResponse.json({
      reply: data.reply || 'He procesado tu información.',
      projectName: data.projectName,
      aiActions: data.aiActions || [],
      newTasks: processedNewTasks,
      newNotes: data.newNotes || [],
      newEvents: data.newEvents || []
    });
  } catch (error: any) {
    console.error('Error in chat API:', error);
    return NextResponse.json({ reply: 'Ocurrió un error al procesar tu solicitud base: ' + error.message, newTasks: [], newNotes: [] }, { status: 500 });
  }
}
