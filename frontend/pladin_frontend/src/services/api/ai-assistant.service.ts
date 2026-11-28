export interface AIPromptRequest {
  topic: string;
  course: string;
  subject: string;
  hoursAvailable: number;
  pedagogicalFocus: string;
}

export interface AIPlanItemProposal {
  id: string;
  dayOrder: number;
  dayLabel: string;
  type: 'Clase' | 'Deber' | 'Lección' | 'Prueba' | 'Examen';
  title: string;
  description: string;
  durationMinutes: number;
  selected: boolean;
}

export interface AIPlanProposalResult {
  id: string;
  topic: string;
  pedagogicalObjective: string;
  recommendedMaterials: string[];
  items: AIPlanItemProposal[];
}

export const aiAssistantService = {
  async generateFromTopic(request: AIPromptRequest): Promise<AIPlanProposalResult> {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          id: `ai-prop-${Date.now()}`,
          topic: request.topic,
          pedagogicalObjective: `Desarrollar la comprensión conceptual y resolución analítica de ${request.topic} en ${request.course}, integrando experimentación y resolución guiada de problemas.`,
          recommendedMaterials: [
            'Guía de ejercicios resueltos con notación SI',
            'Simulador interactivo PhET de cinemática',
            'Rúbrica de evaluación sumativa corta',
          ],
          items: [
            {
              id: 'ai-item-1',
              dayOrder: 1,
              dayLabel: 'Sesión 1 (Lunes)',
              type: 'Clase',
              title: `Fundamentos y deducción matemática: ${request.topic}`,
              description: 'Exposición magistral activa, análisis dimensional y deducción de las 4 ecuaciones horarias fundamentales.',
              durationMinutes: 60,
              selected: true,
            },
            {
              id: 'ai-item-2',
              dayOrder: 2,
              dayLabel: 'Sesión 2 (Miércoles)',
              type: 'Clase',
              title: 'Taller de problemas modelo y gráficas cinemáticas',
              description: 'Resolución grupal de 4 ejercicios típicos y análisis de pendientes en gráficas v-t.',
              durationMinutes: 60,
              selected: true,
            },
            {
              id: 'ai-item-3',
              dayOrder: 2,
              dayLabel: 'Sesión 2 (Miércoles)',
              type: 'Deber',
              title: 'Trabajo autónomo: Guía de 6 problemas contextualizados',
              description: 'Ejercicios de aplicación en situaciones reales (frenado de vehículos y despegue de aeronaves).',
              durationMinutes: 45,
              selected: true,
            },
            {
              id: 'ai-item-4',
              dayOrder: 3,
              dayLabel: 'Sesión 3 (Viernes)',
              type: 'Lección',
              title: 'Control formativo individual y retroalimentación',
              description: 'Prueba corta de 2 problemas numéricos y 1 análisis conceptual con rúbrica inmediata.',
              durationMinutes: 30,
              selected: true,
            },
          ],
        });
      }, 700);
    });
  },

  async generateFromMaterial(file: File, course: string, subject: string): Promise<AIPlanProposalResult> {
    return this.generateFromTopic({
      topic: `Contenidos extraídos de "${file.name}"`,
      course,
      subject,
      hoursAvailable: 4,
      pedagogicalFocus: 'Aprendizaje basado en indagación y problemas',
    });
  },
};
