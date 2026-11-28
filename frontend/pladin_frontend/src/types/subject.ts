export interface Subject {
  id: string;
  name: string;
  code: string;
  color: string;
  hoursPerWeek: number;
  assignedCourses: {
    courseId: string;
    courseName: string;
    parallel: string;
    studentsCount: number;
  }[];
  currentPartial: string;
  progressPercentage: number;
  completedTopics?: number;
  totalTopics?: number;
}
