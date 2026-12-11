export const CATEGORIES = [
  { key: 'work', label: 'Work', color: '#4F7CFF', icon: 'briefcase-outline' },
  { key: 'personal', label: 'Personal', color: '#8B5CF6', icon: 'person-outline' },
  { key: 'birthday', label: 'Birthday', color: '#EC4899', icon: 'gift-outline' },
  { key: 'health', label: 'Health', color: '#10B981', icon: 'fitness-outline' },
  { key: 'other', label: 'Other', color: '#F59E0B', icon: 'ellipsis-horizontal-circle-outline' },
];

export const getCategory = (key) => CATEGORIES.find((c) => c.key === key) || CATEGORIES[CATEGORIES.length - 1];

export const EVENT_COLORS = [
  '#4F7CFF', '#8B5CF6', '#EC4899', '#EF4444', '#F97316',
  '#F59E0B', '#10B981', '#14B8A6', '#06B6D4', '#64748B',
];

export const PRIORITIES = [
  { key: 'low', label: 'Low', color: '#10B981' },
  { key: 'medium', label: 'Medium', color: '#F59E0B' },
  { key: 'high', label: 'High', color: '#EF4444' },
];

export const getPriority = (key) => PRIORITIES.find((p) => p.key === key) || PRIORITIES[1];
