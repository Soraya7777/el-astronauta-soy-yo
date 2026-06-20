export interface User {
  name: string;
  email: string;
  timestamp: string;
}

export interface Signal {
  id: string;
  email: string;
  emotion: string;
  trigger: string;
  translation: string;
  timestamp: string;
}

// URLs de los webhooks de n8n desde variables de entorno
const REGISTER_WEBHOOK_URL = import.meta.env.VITE_N8N_REGISTER_WEBHOOK_URL || '';
const LOG_SIGNAL_WEBHOOK_URL = import.meta.env.VITE_N8N_LOG_SIGNAL_WEBHOOK_URL || '';
const REMINDER_WEBHOOK_URL = import.meta.env.VITE_N8N_REMINDER_WEBHOOK_URL || '';

/**
 * Guarda el usuario en el almacenamiento local como sesión activa.
 */
export const saveUserLocally = (user: User): void => {
  localStorage.setItem('active_user', JSON.stringify(user));
};

/**
 * Obtiene el usuario activo actual si existe.
 */
export const getActiveUser = (): User | null => {
  const data = localStorage.getItem('active_user');
  if (!data) return null;
  try {
    return JSON.parse(data) as User;
  } catch {
    return null;
  }
};

/**
 * Cierra la sesión del usuario actual borrando el almacenamiento local.
 */
export const logoutUser = (): void => {
  localStorage.removeItem('active_user');
  localStorage.removeItem('signals_log');
};

/**
 * Registra un nuevo usuario enviándolo al Webhook de n8n y guardándolo localmente.
 */
export const registerUser = async (name: string, email: string): Promise<{ success: boolean; message: string }> => {
  const timestamp = new Date().toISOString();
  const payload: User = { name, email, timestamp };

  // Guardar localmente siempre
  saveUserLocally(payload);

  if (!REGISTER_WEBHOOK_URL) {
    console.warn('VITE_N8N_REGISTER_WEBHOOK_URL no está configurada. Operando en modo local.');
    return { success: true, message: 'Usuario registrado localmente (Modo Desarrollo).' };
  }

  try {
    const response = await fetch(REGISTER_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Error del servidor: ${response.status} ${response.statusText}`);
    }

    return { success: true, message: 'Protocolo de registro completado en n8n.' };
  } catch (error) {
    console.error('Error al registrar usuario en n8n:', error);
    // Retorna éxito verdadero porque se guardó localmente y queremos que la simulación de PWA no se rompa
    return { 
      success: true, 
      message: 'Registro guardado localmente debido a una falla de conexión.' 
    };
  }
};

/**
 * Guarda una señal emocional enviándola a n8n y almacenándola en el historial local.
 */
export const logSignal = async (
  email: string,
  emotion: string,
  trigger: string,
  translation: string
): Promise<{ success: boolean; message: string }> => {
  const timestamp = new Date().toISOString();
  const id = Math.random().toString(36).substring(2, 11);
  const payload: Signal = { id, email, emotion, trigger, translation, timestamp };

  // Guardar en el historial local de señales
  const existingSignals = getSignalsLocally();
  existingSignals.unshift(payload); // Añadir al inicio para que se muestre la más reciente
  localStorage.setItem('signals_log', JSON.stringify(existingSignals));

  if (!LOG_SIGNAL_WEBHOOK_URL) {
    console.warn('VITE_N8N_LOG_SIGNAL_WEBHOOK_URL no está configurada. Guardando señal localmente.');
    return { success: true, message: 'Señal guardada localmente (Modo Desarrollo).' };
  }

  try {
    const response = await fetch(LOG_SIGNAL_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        emotion,
        trigger,
        translation,
        timestamp
      }),
    });

    if (!response.ok) {
      throw new Error(`Error del servidor: ${response.status} ${response.statusText}`);
    }

    try {
      const data = await response.json();
      let extractedMessage = '';
      
      if (Array.isArray(data) && data[0]) {
        extractedMessage = data[0].message || data[0].output || '';
      } else if (data) {
        extractedMessage = data.message || data.output || '';
      }

      if (extractedMessage) {
        // Buscar la señal recién guardada en el historial local y sobreescribir su traducción con la respuesta de la IA
        const updatedSignals = getSignalsLocally();
        const index = updatedSignals.findIndex(s => s.id === id);
        if (index !== -1) {
          updatedSignals[index].translation = extractedMessage;
          localStorage.setItem('signals_log', JSON.stringify(updatedSignals));
        }
        return { success: true, message: extractedMessage };
      }
    } catch {
      // Si la respuesta no es JSON o falla al parsear, continúa con el mensaje por defecto
    }

    return { success: true, message: 'Señal enviada a n8n y guardada localmente.' };
  } catch (error) {
    console.error('Error al enviar señal a n8n:', error);
    return { 
      success: true, 
      message: 'Señal guardada localmente debido a una falla de conexión.' 
    };
  }
};

/**
 * Obtiene la lista de señales guardadas localmente.
 */
export const getSignalsLocally = (): Signal[] => {
  const data = localStorage.getItem('signals_log');
  if (!data) return getMockSignals();
  try {
    const parsed = JSON.parse(data);
    if (Array.isArray(parsed)) {
      return parsed as Signal[];
    }
    return getMockSignals();
  } catch {
    return getMockSignals();
  }
};

/**
 * Retorna un conjunto inicial de señales simuladas para poblar el "Estado de Observación"
 * y dar una sensación inicial inmersiva.
 */
export const getMockSignals = (): Signal[] => {
  return [
    {
      id: 'mock-1',
      email: 'astronauta@deepspace.com',
      emotion: 'Aceptación del vacío',
      trigger: 'Ver las estrellas perderse en la penumbra tras apagar los propulsores.',
      translation: 'El silencio exterior refleja la necesidad de pausar mi propio ruido interior.',
      timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() // hace 1 día
    },
    {
      id: 'mock-2',
      email: 'astronauta@deepspace.com',
      emotion: 'Asombro distante',
      trigger: 'Observar la curvatura de la Tierra a través de la escotilla principal.',
      translation: 'Mis problemas cotidianos son minúsculos frente a la magnitud del universo.',
      timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() // hace 3 días
    }
  ];
};

/**
 * Registra el consentimiento para envío de recordatorio al Webhook de n8n y lo guarda localmente.
 */
export const logReminderConsent = async (
  email: string,
  consent: boolean
): Promise<{ success: boolean; message: string }> => {
  const timestamp = new Date().toISOString();
  const payload = { email, consent, timestamp };

  // Guardar localmente
  localStorage.setItem('return_consent', JSON.stringify(payload));

  if (!REMINDER_WEBHOOK_URL) {
    console.warn('VITE_N8N_REMINDER_WEBHOOK_URL no está configurada. Operando en modo local.');
    return { success: true, message: 'Consentimiento guardado localmente (Modo Desarrollo).' };
  }

  try {
    const response = await fetch(REMINDER_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Error del servidor: ${response.status} ${response.statusText}`);
    }

    return { success: true, message: 'Consentimiento registrado en n8n.' };
  } catch (error) {
    console.error('Error al registrar consentimiento en n8n:', error);
    return {
      success: true,
      message: 'Consentimiento guardado localmente debido a una falla de conexión.'
    };
  }
};
