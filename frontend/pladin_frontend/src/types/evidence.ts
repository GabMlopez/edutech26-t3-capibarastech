export interface ClassEvidence {
  id: string;
  activityId: string;
  activityTitle: string;
  subjectName: string;
  courseName: string;
  parallel: string;
  date: string;
  type: string;
  status: 'Registrada' | 'Pendiente' | 'Con observaciones';
  observations: string;
  fileAttachmentName?: string;
  fileAttachmentSize?: string;
  registeredAt: string;
}
