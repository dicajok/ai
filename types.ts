
export interface Category {
  id: string;
  name: string;
  icon?: string; // Emoji or icon name
}

export interface Tool {
  id: string;
  title: string;
  url: string;
  description: string;
  categoryId: string;
  isFavorite: boolean;
  isActive: boolean; // Added: Controls visibility on the main dashboard
  createdAt: number;
}

export interface ToolFormData {
  title: string;
  url: string;
  description: string;
  categoryId: string;
}
