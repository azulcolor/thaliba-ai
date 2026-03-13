import { useState, useMemo, useEffect } from 'react';
import { KanbanTask, TaskStatus } from '@/types';
import { Circle, Clock, CheckCircle2, X, Bug, Rocket, Palette, FileText, Flag, Calendar as CalendarIcon, ChevronDown, Filter, ArrowUpDown } from 'lucide-react';
import { format, isPast, isToday, isTomorrow, isThisWeek, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

interface KanbanBoardProps {
  tasks: KanbanTask[];
  onUpdateTaskStatus: (taskId: string, newStatus: TaskStatus) => void;
  isGlobalView?: boolean;
  initialFilters?: {
    dueDate?: string;
    priority?: string;
    category?: string;
  };
}

const CATEGORIES = ['marketing', 'tech', 'design', 'finance', 'operations', 'content', 'legal', 'general'];

const CATEGORY_COLORS: Record<string, string> = {
  marketing: 'bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300',
  tech:       'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
  design:     'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300',
  finance:    'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300',
  operations: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  content:    'bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-300',
  legal:      'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  general:    'bg-gray-100 text-gray-600 dark:bg-gray-500/20 dark:text-gray-400',
};

export default function KanbanBoard({ tasks, onUpdateTaskStatus, isGlobalView = false, initialFilters }: KanbanBoardProps) {
  const [selectedTask, setSelectedTask] = useState<KanbanTask | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  // Filter state — seeded from initialFilters if provided
  const [filterDueDate, setFilterDueDate] = useState<string>(initialFilters?.dueDate || 'all');
  const [filterPriority, setFilterPriority] = useState<string>(initialFilters?.priority || 'all');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>(initialFilters?.category || 'all');
  const [sortBy, setSortBy] = useState<string>('default');

  // If initialFilters are provided, show the filter bar automatically
  useEffect(() => {
    if (initialFilters && Object.values(initialFilters).some(v => v && v !== 'all')) {
      setShowFilters(true);
      if (initialFilters.dueDate) setFilterDueDate(initialFilters.dueDate);
      if (initialFilters.priority) setFilterPriority(initialFilters.priority);
      if (initialFilters.category) setFilterCategory(initialFilters.category);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFilters?.dueDate, initialFilters?.priority, initialFilters?.category]);

  const columns: { id: TaskStatus; title: string; icon: React.ReactNode; color: string; bgColor: string }[] = [
    { id: 'todo',        title: 'Pendiente',  icon: <Circle className="w-4 h-4" />,       color: 'text-gray-500 dark:text-gray-400',  bgColor: 'bg-gray-100 dark:bg-[#2d2d2d]'       },
    { id: 'in-progress', title: 'En Progreso', icon: <Clock className="w-4 h-4" />,        color: 'text-blue-500 dark:text-blue-400',  bgColor: 'bg-blue-50 dark:bg-blue-900/20'      },
    { id: 'done',        title: 'Terminado',  icon: <CheckCircle2 className="w-4 h-4" />, color: 'text-green-500 dark:text-green-400', bgColor: 'bg-green-50 dark:bg-green-900/20'    },
  ];

  const getTaskTypeIcon = (type?: string) => {
    switch (type) {
      case 'bug':     return <Bug     className="w-4 h-4 text-red-500"    />;
      case 'feature': return <Rocket  className="w-4 h-4 text-purple-500" />;
      case 'design':  return <Palette className="w-4 h-4 text-pink-500"   />;
      case 'content': return <FileText className="w-4 h-4 text-blue-500"  />;
      default:        return <Circle  className="w-4 h-4 text-gray-400"   />;
    }
  };

  const getPriorityFlag = (priority?: string) => {
    switch (priority) {
      case 'high':   return <Flag className="w-4 h-4 text-red-500    fill-red-500"    />;
      case 'medium': return <Flag className="w-4 h-4 text-yellow-500 fill-yellow-500" />;
      case 'low':    return <Flag className="w-4 h-4 text-blue-400   fill-blue-400"   />;
      default:       return <Flag className="w-4 h-4 text-gray-300"                   />;
    }
  };

  // Unique categories from current tasks
  const availableCategories = useMemo(() => {
    const cats = Array.from(new Set(tasks.map(t => t.category).filter(Boolean))) as string[];
    return cats;
  }, [tasks]);

  // Apply all filters + sort
  const filteredTasks = useMemo(() => {
    let result = [...tasks];

    if (filterPriority !== 'all') result = result.filter(t => t.priority === filterPriority);
    if (filterType !== 'all')     result = result.filter(t => t.taskType === filterType);
    if (filterCategory !== 'all') result = result.filter(t => t.category === filterCategory);

    if (filterDueDate !== 'all') {
      result = result.filter(t => {
        if (!t.dueDate) return filterDueDate === 'no-date';
        const d = parseISO(t.dueDate);
        if (filterDueDate === 'today')     return isToday(d);
        if (filterDueDate === 'tomorrow')  return isTomorrow(d);
        if (filterDueDate === 'this-week') return isThisWeek(d, { weekStartsOn: 1 });
        if (filterDueDate === 'overdue')   return isPast(d) && !isToday(d) && t.status !== 'done';
        return true;
      });
    }

    if (sortBy === 'due-asc')  result.sort((a, b) => (a.dueDate ?? 'z').localeCompare(b.dueDate ?? 'z'));
    if (sortBy === 'due-desc') result.sort((a, b) => (b.dueDate ?? '').localeCompare(a.dueDate ?? ''));
    if (sortBy === 'priority') {
      const order = { high: 0, medium: 1, low: 2, undefined: 3 };
      result.sort((a, b) => (order[a.priority as keyof typeof order] ?? 3) - (order[b.priority as keyof typeof order] ?? 3));
    }
    if (sortBy === 'created')  result.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));

    return result;
  }, [tasks, filterDueDate, filterPriority, filterType, filterCategory, sortBy]);

  const activeFilterCount = [filterDueDate, filterPriority, filterType, filterCategory].filter(f => f !== 'all').length;

  const handleDragStart = (e: React.DragEvent, taskId: string) => { e.dataTransfer.setData('taskId', taskId); };
  const handleDrop = (e: React.DragEvent, newStatus: TaskStatus) => {
    const taskId = e.dataTransfer.getData('taskId');
    if (taskId) onUpdateTaskStatus(taskId, newStatus);
  };
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); };

  const SelectFilter = ({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) => (
    <div className="relative">
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="appearance-none pl-3 pr-8 py-1.5 text-xs font-medium rounded-lg border border-gray-200 dark:border-[#444] bg-white dark:bg-[#2d2d2d] text-gray-700 dark:text-gray-300 cursor-pointer focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] transition-colors"
      >
        <option value="all">{label}: Todos</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
    </div>
  );

  return (
    <div className="h-full w-full flex flex-col overflow-hidden">
      {/* Filter Bar */}
      <div className="shrink-0 px-4 py-2 border-b border-gray-200 dark:border-[#333] bg-white dark:bg-[#252526]">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors
              ${showFilters || activeFilterCount > 0
                ? 'bg-[var(--color-primary)]/10 border-[var(--color-primary)]/30 text-[var(--color-primary)]'
                : 'border-gray-200 dark:border-[#444] text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-[#333]'
              }`}
          >
            <Filter className="w-3.5 h-3.5" />
            Filtros
            {activeFilterCount > 0 && (
              <span className="bg-[var(--color-primary)] text-white rounded-full w-4 h-4 text-[10px] flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          {(showFilters || activeFilterCount > 0) && (
            <>
              <SelectFilter
                label="Fecha"
                value={filterDueDate}
                onChange={setFilterDueDate}
                options={[
                  { value: 'today',     label: 'Vence Hoy'       },
                  { value: 'tomorrow',  label: 'Vence Mañana'    },
                  { value: 'this-week', label: 'Esta Semana'     },
                  { value: 'overdue',   label: '🔴 Vencidas'    },
                  { value: 'no-date',   label: 'Sin Fecha'       },
                ]}
              />
              <SelectFilter
                label="Prioridad"
                value={filterPriority}
                onChange={setFilterPriority}
                options={[
                  { value: 'high',   label: '🔴 Alta'   },
                  { value: 'medium', label: '🟡 Media'  },
                  { value: 'low',    label: '🔵 Baja'   },
                ]}
              />
              <SelectFilter
                label="Tipo"
                value={filterType}
                onChange={setFilterType}
                options={[
                  { value: 'bug',     label: '🐛 Bug'     },
                  { value: 'feature', label: '🚀 Feature' },
                  { value: 'design',  label: '🎨 Diseño' },
                  { value: 'content', label: '📝 Contenido' },
                  { value: 'default', label: '⚪ General'   },
                ]}
              />
              {availableCategories.length > 0 && (
                <SelectFilter
                  label="Categoría"
                  value={filterCategory}
                  onChange={setFilterCategory}
                  options={availableCategories.map(c => ({ value: c, label: c.charAt(0).toUpperCase() + c.slice(1) }))}
                />
              )}
              <div className="h-5 w-px bg-gray-200 dark:bg-[#444] mx-1" />
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value)}
                  className="appearance-none pl-3 pr-8 py-1.5 text-xs font-medium rounded-lg border border-gray-200 dark:border-[#444] bg-white dark:bg-[#2d2d2d] text-gray-700 dark:text-gray-300 cursor-pointer focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] transition-colors"
                >
                  <option value="default">↕ Ordenar</option>
                  <option value="due-asc">Fecha límite ↑</option>
                  <option value="due-desc">Fecha límite ↓</option>
                  <option value="priority">Prioridad</option>
                  <option value="created">Más recientes</option>
                </select>
                <ArrowUpDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
              </div>
              {activeFilterCount > 0 && (
                <button
                  onClick={() => { setFilterDueDate('all'); setFilterPriority('all'); setFilterType('all'); setFilterCategory('all'); setSortBy('default'); }}
                  className="text-xs text-red-500 hover:text-red-600 font-medium px-2 py-1 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors"
                >
                  Limpiar
                </button>
              )}
            </>
          )}

          {activeFilterCount > 0 && (
            <span className="ml-auto text-xs text-gray-400 dark:text-gray-500">
              {filteredTasks.length} de {tasks.length} tareas
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-x-hidden overflow-y-auto p-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full">
          {columns.map((col) => (
            <div
              key={col.id}
              className="flex flex-col h-auto lg:h-full min-h-[200px] bg-[#f4f5f7] dark:bg-[#252526] rounded-xl border border-gray-200 dark:border-[#333] overflow-hidden"
              onDrop={(e) => handleDrop(e, col.id)}
              onDragOver={handleDragOver}
            >
              <div className={`p-3 border-b flex items-center space-x-2 border-gray-200 dark:border-[#333] ${col.bgColor}`}>
                <span className={col.color}>{col.icon}</span>
                <h3 className="font-semibold text-sm text-gray-800 dark:text-gray-200 uppercase tracking-wider">{col.title}</h3>
                <span className="ml-auto text-xs font-bold bg-white dark:bg-[#1e1e1e] text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded-md border border-gray-200 dark:border-[#333]">
                  {filteredTasks.filter((t) => t.status === col.id).length}
                </span>
              </div>
              <div className="p-3 flex-1 overflow-y-auto space-y-2.5">
                {filteredTasks
                  .filter((t) => t.status === col.id)
                  .map((task) => (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onClick={() => setSelectedTask(task)}
                      className="p-3.5 rounded-lg bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-[#333] transition-all shadow-sm cursor-grab active:cursor-grabbing hover:border-[var(--color-primary)] hover:shadow-md group flex flex-col gap-2"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div className="flex items-start gap-2 max-w-[85%]">
                          <div className="mt-0.5 opacity-80 group-hover:opacity-100 transition-opacity">
                            {getTaskTypeIcon(task.taskType)}
                          </div>
                          <p className="text-[13px] font-medium text-gray-800 dark:text-gray-200 leading-snug">{task.title}</p>
                        </div>
                        <div className="flex-shrink-0" title={`Prioridad: ${task.priority || 'Normal'}`}>
                          {getPriorityFlag(task.priority)}
                        </div>
                      </div>
                      {task.description && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mt-1 mb-2">
                          {task.description}
                        </p>
                      )}
                      {/* Category Badge */}
                      {task.category && (
                        <span className={`self-start text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${CATEGORY_COLORS[task.category] || CATEGORY_COLORS.general}`}>
                          {task.category}
                        </span>
                      )}
                      {/* Fechas */}
                      {(task.createdAt || task.dueDate) && (
                        <div className="flex items-center gap-3 mt-1 pt-2 border-t border-gray-100 dark:border-[#333]">
                           {task.dueDate ? (() => {
                              const dateObj = parseISO(task.dueDate);
                              const past  = isPast(dateObj) && !isToday(dateObj) && task.status !== 'done';
                              const today = isToday(dateObj) && task.status !== 'done';
                              return (
                                <div className={`flex items-center gap-1 text-[11px] font-medium ${past ? 'text-red-500 bg-red-50 dark:bg-red-500/10 px-1.5 py-0.5 rounded' : today ? 'text-orange-500 bg-orange-50 dark:bg-orange-500/10 px-1.5 py-0.5 rounded' : 'text-gray-400 dark:text-gray-500'}`}>
                                  <CalendarIcon className="w-3 h-3" />
                                  {past ? 'Vencida' : today ? 'Hoy' : format(dateObj, 'd MMM', { locale: es })}
                                </div>
                              );
                           })() : null}
                           {task.createdAt && !task.dueDate && (
                               <div className="flex items-center gap-1 text-[11px] text-gray-400 dark:text-gray-500">
                                 <Clock className="w-3 h-3" />
                                 {format(parseISO(task.createdAt), 'd MMM', { locale: es })}
                               </div>
                           )}
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Task Detail Modal */}
      {selectedTask && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setSelectedTask(null)}>
          <div
            className="w-full max-w-lg rounded-xl shadow-2xl overflow-hidden flex flex-col bg-white dark:bg-[#252526] border border-gray-200 dark:border-[#333]"
            onClick={(e) => e.stopPropagation()}
            style={{ maxHeight: '90vh' }}
          >
            <div className="p-6 border-b border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#1e1e1e]">
              <div className="flex justify-between items-start gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-1">{getTaskTypeIcon(selectedTask.taskType)}</div>
                  <h2 className="text-lg font-semibold text-gray-800 dark:text-white leading-tight">{selectedTask.title}</h2>
                </div>
                <button onClick={() => setSelectedTask(null)} className="p-1.5 rounded-md text-gray-500 hover:bg-gray-200 dark:hover:bg-[#333] transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-4 ml-7">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-[#2d2d2d] border border-gray-200 dark:border-[#333] text-gray-600 dark:text-gray-300">
                  <span className="w-2 h-2 rounded-full bg-[var(--color-primary)]"></span>
                  {columns.find(c => c.id === selectedTask.status)?.title || selectedTask.status}
                </div>
                {selectedTask.priority && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-[#2d2d2d] border border-gray-200 dark:border-[#333] text-gray-600 dark:text-gray-300">
                    {getPriorityFlag(selectedTask.priority)}
                    <span className="capitalize">{selectedTask.priority}</span>
                  </div>
                )}
                {selectedTask.category && (
                  <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-1 rounded ${CATEGORY_COLORS[selectedTask.category] || CATEGORY_COLORS.general}`}>
                    {selectedTask.category}
                  </span>
                )}
                {selectedTask.dueDate && (
                  <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${isPast(parseISO(selectedTask.dueDate)) && selectedTask.status !== 'done' ? 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400' : 'bg-white dark:bg-[#2d2d2d] border-gray-200 dark:border-[#333] text-gray-600 dark:text-gray-300'}`}>
                    <CalendarIcon className="w-3.5 h-3.5" />
                    Vence: {format(parseISO(selectedTask.dueDate), 'PPP', { locale: es })}
                  </div>
                )}
              </div>
            </div>
            <div className="p-6 overflow-y-auto space-y-6 bg-white dark:bg-[#252526]">
              <div>
                <h3 className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">Descripción</h3>
                <p className="text-[13px] text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
                  {selectedTask.description || 'Sin descripción proporcionada.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
