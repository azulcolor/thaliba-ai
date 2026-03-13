export type TaskStatus = 'todo' | 'in-progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface KanbanTask {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority?: TaskPriority;
  taskType?: 'bug' | 'feature' | 'design' | 'content' | 'default';
  color?: string; // Hex code or tailwind class
  images?: string[]; // Array of image URLs
  createdAt: string; // ISO string value
  dueDate?: string; // ISO string value
  category?: string; // AI-assigned category
}

export interface ProjectNote {
  id: string;
  title: string;
  content: string;
  date: string;
  icon?: string;
  category?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // ISO string
  description?: string;
  color?: string; // e.g. 'purple', 'blue', 'green'
  projectId?: string;
  category?: string;
}

export interface Project {
  id: string;
  name: string;
  tasks: KanbanTask[];
  notes: ProjectNote[];
  events: CalendarEvent[];
  icon?: string;
}

export interface ChatMessage {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  timestamp: string;
}
