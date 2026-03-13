'use client';

import { useState, useMemo, useEffect } from 'react';
import { KanbanTask, CalendarEvent } from '@/types';
import { 
  ChevronLeft, ChevronRight, Calendar, 
  Flag, X, Clock, AlignLeft, Circle, Filter, ChevronDown
} from 'lucide-react';
import { 
  format, startOfMonth, endOfMonth, eachDayOfInterval, 
  isSameMonth, isToday, addMonths, subMonths, 
  parseISO, getDay, startOfDay
} from 'date-fns';
import { es } from 'date-fns/locale';

interface CalendarViewProps {
  tasks: KanbanTask[];
  events: CalendarEvent[];
  projectName: string;
  initialFilters?: {
    show?: 'all' | 'events' | 'tasks';
    category?: string;
  };
}

const EVENT_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
  purple: { bg: 'bg-purple-100 dark:bg-purple-500/20', text: 'text-purple-700 dark:text-purple-300', dot: 'bg-purple-500' },
  blue:   { bg: 'bg-blue-100 dark:bg-blue-500/20',   text: 'text-blue-700 dark:text-blue-300',   dot: 'bg-blue-500'   },
  green:  { bg: 'bg-green-100 dark:bg-green-500/20', text: 'text-green-700 dark:text-green-300', dot: 'bg-green-500'  },
  red:    { bg: 'bg-red-100 dark:bg-red-500/20',     text: 'text-red-700 dark:text-red-300',     dot: 'bg-red-500'    },
  orange: { bg: 'bg-orange-100 dark:bg-orange-500/20', text: 'text-orange-700 dark:text-orange-300', dot: 'bg-orange-500' },
  default:{ bg: 'bg-gray-100 dark:bg-gray-500/20',   text: 'text-gray-700 dark:text-gray-300',   dot: 'bg-gray-400'   },
};

type DayItem = 
  | { kind: 'event'; data: CalendarEvent }
  | { kind: 'task';  data: KanbanTask   };

export default function CalendarView({ tasks, events, projectName, initialFilters }: CalendarViewProps) {
  const today = useMemo(() => startOfDay(new Date()), []);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedItem, setSelectedItem] = useState<DayItem | null>(null);

  // Filters
  const [filterShow, setFilterShow] = useState<'all' | 'events' | 'tasks'>(initialFilters?.show || 'all');
  const [filterCategory, setFilterCategory] = useState(initialFilters?.category || 'all');
  const [filterDoneTasks, setFilterDoneTasks] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    if (initialFilters?.show && initialFilters.show !== 'all') { setFilterShow(initialFilters.show); setShowFilters(true); }
    if (initialFilters?.category && initialFilters.category !== 'all') { setFilterCategory(initialFilters.category); setShowFilters(true); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFilters?.show, initialFilters?.category]);

  const isCurrentMonth = isSameMonth(currentDate, today);

  const monthStart = startOfMonth(currentDate);
  const monthEnd   = endOfMonth(currentDate);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startWeekDay = (getDay(monthStart) + 6) % 7;
  const paddingDays = Array.from({ length: startWeekDay });

  // Categories available
  const availableCategories = useMemo(() => {
    const evtCats = events.map(e => e.category).filter(Boolean) as string[];
    const taskCats = tasks.map(t => t.category).filter(Boolean) as string[];
    return Array.from(new Set([...evtCats, ...taskCats]));
  }, [tasks, events]);

  // Filtered events + tasks
  const filteredEvents = useMemo(() => events.filter(e => {
    if (filterShow === 'tasks') return false;
    if (filterCategory !== 'all' && e.category !== filterCategory) return false;
    return true;
  }), [events, filterShow, filterCategory]);

  const filteredTasks = useMemo(() => tasks.filter(t => {
    if (filterShow === 'events') return false;
    if (!t.dueDate) return false;
    if (!filterDoneTasks && t.status === 'done') return false;
    if (filterCategory !== 'all' && t.category !== filterCategory) return false;
    return true;
  }), [tasks, filterShow, filterDoneTasks, filterCategory]);

  // Build day map
  const dayMap = useMemo(() => {
    const map = new Map<string, DayItem[]>();
    filteredTasks.forEach(task => {
      const key = format(parseISO(task.dueDate!), 'yyyy-MM-dd');
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push({ kind: 'task', data: task });
    });
    filteredEvents.forEach(evt => {
      if (!evt.date) return;
      const key = format(parseISO(evt.date), 'yyyy-MM-dd');
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push({ kind: 'event', data: evt });
    });
    return map;
  }, [filteredTasks, filteredEvents]);

  const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const getColorScheme = (color?: string) => EVENT_COLORS[color ?? 'default'] ?? EVENT_COLORS.default;
  const getPriorityColor = (priority?: string) => {
    if (priority === 'high')   return 'bg-red-500';
    if (priority === 'medium') return 'bg-yellow-500';
    return 'bg-blue-400';
  };

  const activeFilterCount = [filterShow !== 'all', filterCategory !== 'all', !filterDoneTasks].filter(Boolean).length;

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
    <div className="h-full flex flex-col overflow-hidden bg-[#fdfdfd] dark:bg-[#1e1e1e]">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-[#333] bg-white dark:bg-[#252526] shrink-0 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100 capitalize">
              {format(currentDate, 'MMMM yyyy', { locale: es })}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">{projectName}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Filters toggle */}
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

          <div className="h-5 w-px bg-gray-200 dark:bg-[#444]" />

          {/* Month nav */}
          <button onClick={() => setCurrentDate(subMonths(currentDate, 1))} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-[#333] text-gray-600 dark:text-gray-300 transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </button>
          {/* Only show "Hoy" when not on current month */}
          {!isCurrentMonth && (
            <button
              onClick={() => setCurrentDate(new Date())}
              className="px-3 py-1.5 text-sm font-medium rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)] hover:bg-[var(--color-primary)]/20 transition-colors"
            >
              ← Hoy
            </button>
          )}
          <button onClick={() => setCurrentDate(addMonths(currentDate, 1))} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-[#333] text-gray-600 dark:text-gray-300 transition-colors">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Filter row */}
      {(showFilters) && (
        <div className="shrink-0 px-6 py-2 border-b border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#252526] flex flex-wrap items-center gap-2">
          <SelectFilter
            label="Mostrar"
            value={filterShow}
            onChange={v => setFilterShow(v as 'all' | 'events' | 'tasks')}
            options={[
              { value: 'events', label: '🗓 Solo Eventos' },
              { value: 'tasks',  label: '✅ Solo Tareas'  },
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
          <label className="flex items-center gap-2 text-xs font-medium text-gray-600 dark:text-gray-400 select-none cursor-pointer">
            <input
              type="checkbox"
              checked={filterDoneTasks}
              onChange={e => setFilterDoneTasks(e.target.checked)}
              className="rounded border-gray-300 dark:border-[#555] text-[var(--color-primary)] focus:ring-[var(--color-primary)]"
            />
            Mostrar tareas completadas
          </label>
          {activeFilterCount > 0 && (
            <button
              onClick={() => { setFilterShow('all'); setFilterCategory('all'); setFilterDoneTasks(true); }}
              className="text-xs text-red-500 hover:text-red-600 font-medium px-2 py-1 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors ml-auto"
            >
              Limpiar
            </button>
          )}
        </div>
      )}

      {/* Calendar Grid (Desktop) */}
      <div className="hidden md:flex flex-1 flex-col overflow-y-auto p-4">
        {/* Weekday headers */}
        <div className="grid grid-cols-7 mb-2">
          {WEEKDAYS.map(d => (
            <div key={d} className="text-center text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider py-2">
              {d}
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-1">
          {paddingDays.map((_, i) => (
            <div key={`pad-${i}`} className="min-h-[90px] rounded-lg" />
          ))}

          {daysInMonth.map(day => {
            const key = format(day, 'yyyy-MM-dd');
            const items = dayMap.get(key) || [];
            const isTodayDay = isToday(day);

            return (
              <div
                key={key}
                className={`min-h-[90px] p-1.5 rounded-lg border transition-colors
                  ${isTodayDay
                    ? 'bg-[var(--color-primary)]/5 border-[var(--color-primary)]/40'
                    : 'border-transparent hover:border-gray-200 dark:hover:border-[#333] hover:bg-gray-50 dark:hover:bg-[#252526]'
                  }
                `}
              >
                <div className="flex justify-end mb-1">
                  <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-sm font-semibold
                    ${isTodayDay
                      ? 'bg-[var(--color-primary)] text-white'
                      : 'text-gray-700 dark:text-gray-300'
                    }
                  `}>
                    {format(day, 'd')}
                  </span>
                </div>

                <div className="space-y-1 text-[10px] sm:text-[11px]">
                  {items.slice(0, 3).map((item) => {
                    if (item.kind === 'event') {
                      const cs = getColorScheme(item.data.color);
                      return (
                        <button
                          key={item.data.id}
                          onClick={() => setSelectedItem(item)}
                          className={`w-full text-left flex items-center gap-1 px-1.5 py-0.5 rounded font-medium truncate ${cs.bg} ${cs.text} hover:opacity-80 transition-opacity`}
                        >
                          <span className={`w-1 h-1 rounded-full shrink-0 ${cs.dot}`} />
                          {item.data.title}
                        </button>
                      );
                    } else {
                      const isDone = item.data.status === 'done';
                      return (
                        <button
                          key={item.data.id}
                          onClick={() => setSelectedItem(item)}
                          className={`w-full text-left flex items-center gap-1 px-1.5 py-0.5 rounded font-medium truncate transition-opacity hover:opacity-80
                            ${isDone
                              ? 'bg-green-100 dark:bg-green-500/20 text-green-700 dark:text-green-300 line-through'
                              : 'bg-gray-100 dark:bg-[#333] text-gray-700 dark:text-gray-300'
                            }
                          `}
                        >
                          <span className={`w-1 h-1 rounded-full shrink-0 ${isDone ? 'bg-green-500' : getPriorityColor(item.data.priority)}`} />
                          {item.data.title}
                        </button>
                      );
                    }
                  })}
                  {items.length > 3 && (
                    <div className="text-[9px] text-gray-400 dark:text-gray-500 pl-1">
                      +{items.length - 3} más
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* List View (Mobile) */}
      <div className="md:hidden flex-1 overflow-y-auto px-4 py-2 space-y-4">
        {daysInMonth.map(day => {
          const key = format(day, 'yyyy-MM-dd');
          const items = dayMap.get(key) || [];
          if (items.length === 0) return null;

          return (
            <div key={`list-${key}`} className="space-y-2">
              <div className="sticky top-0 bg-[#fdfdfd] dark:bg-[#1e1e1e] py-2 flex items-center gap-2 z-10">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shadow-sm ${isToday(day) ? 'bg-[var(--color-primary)] text-white' : 'bg-gray-100 dark:bg-[#2d2d2d] text-gray-600 dark:text-gray-400'}`}>
                  {format(day, 'd')}
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-gray-800 dark:text-gray-200 capitalize">{format(day, 'EEEE', { locale: es })}</span>
                  <span className="text-[10px] text-gray-500 dark:text-gray-400">{format(day, 'd MMMM', { locale: es })}</span>
                </div>
              </div>
              
              <div className="space-y-2 pl-10">
                {items.map(item => {
                  if (item.kind === 'event') {
                    const cs = getColorScheme(item.data.color);
                    return (
                      <button
                        key={item.data.id}
                        onClick={() => setSelectedItem(item)}
                        className={`w-full text-left p-3 rounded-xl flex flex-col gap-1 border transition-all ${cs.bg} ${cs.text} border-transparent hover:shadow-md`}
                      >
                         <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${cs.dot}`} />
                            <span className="text-sm font-bold leading-tight">{item.data.title}</span>
                         </div>
                         <div className="flex items-center gap-1.5 opacity-70 text-[11px] ml-4">
                            <Clock className="w-3 h-3" />
                            <span>{format(parseISO(item.data.date), 'p')}</span>
                         </div>
                      </button>
                    );
                  } else {
                    const isDone = item.data.status === 'done';
                    return (
                      <button
                        key={item.data.id}
                        onClick={() => setSelectedItem(item)}
                        className={`w-full text-left p-3 rounded-xl flex flex-col gap-1 border border-gray-100 dark:border-[#333] transition-all bg-white dark:bg-[#252526] hover:shadow-md
                          ${isDone ? 'opacity-50' : ''}
                        `}
                      >
                         <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${isDone ? 'bg-green-500' : getPriorityColor(item.data.priority)}`} />
                            <span className={`text-sm font-bold text-gray-800 dark:text-gray-200 leading-tight ${isDone ? 'line-through' : ''}`}>
                              {item.data.title}
                            </span>
                         </div>
                         <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 text-[11px] ml-4">
                            <Flag className={`w-3 h-3 ${item.data.priority === 'high' ? 'text-red-500' : ''}`} />
                            <span className="capitalize">{item.data.priority || 'Normal'}</span>
                         </div>
                      </button>
                    );
                  }
                })}
              </div>
            </div>
          );
        })}
        {Array.from(dayMap.values()).flat().length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Calendar className="w-12 h-12 text-gray-300 mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No hay tareas o eventos para este mes.</p>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedItem && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center p-6 bg-black/30 backdrop-blur-sm"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#252526] rounded-2xl shadow-2xl border border-gray-200 dark:border-[#333] overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            {selectedItem.kind === 'event' ? (
              <>
                <div className={`p-5 ${getColorScheme(selectedItem.data.color).bg}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className={`text-xs font-bold uppercase tracking-wider mb-1 ${getColorScheme(selectedItem.data.color).text}`}>
                        Evento{selectedItem.data.category ? ` · ${selectedItem.data.category}` : ''}
                      </div>
                      <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">{selectedItem.data.title}</h3>
                    </div>
                    <button onClick={() => setSelectedItem(null)} className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 mt-3 text-sm text-gray-600 dark:text-gray-300">
                    <Clock className="w-4 h-4" />
                    <span>{format(parseISO(selectedItem.data.date), "PPP 'a las' p", { locale: es })}</span>
                  </div>
                </div>
                {selectedItem.data.description && (
                  <div className="p-5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">
                      <AlignLeft className="w-3.5 h-3.5" /> Descripción
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-300">{selectedItem.data.description}</p>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="p-5 bg-gray-50 dark:bg-[#1e1e1e] border-b border-gray-200 dark:border-[#333]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider mb-1 text-gray-400 dark:text-gray-500">
                        Tarea · Fecha Límite{selectedItem.data.category ? ` · ${selectedItem.data.category}` : ''}
                      </div>
                      <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">{selectedItem.data.title}</h3>
                    </div>
                    <button onClick={() => setSelectedItem(null)} className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium
                      ${selectedItem.data.status === 'done'
                        ? 'bg-green-100 dark:bg-green-500/20 text-green-700 dark:text-green-300'
                        : selectedItem.data.status === 'in-progress'
                        ? 'bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300'
                        : 'bg-gray-100 dark:bg-gray-500/20 text-gray-700 dark:text-gray-300'
                      }`}>
                      <Circle className="w-3 h-3" />
                      {selectedItem.data.status === 'done' ? 'Terminado' : selectedItem.data.status === 'in-progress' ? 'En Progreso' : 'Pendiente'}
                    </div>
                    {selectedItem.data.priority && (
                      <div className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-gray-100 dark:bg-gray-500/20 text-gray-700 dark:text-gray-300">
                        <Flag className={`w-3 h-3 ${selectedItem.data.priority === 'high' ? 'text-red-500 fill-red-500' : selectedItem.data.priority === 'medium' ? 'text-yellow-500 fill-yellow-500' : 'text-blue-400 fill-blue-400'}`} />
                        {selectedItem.data.priority}
                      </div>
                    )}
                    {selectedItem.data.dueDate && (
                      <div className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-gray-100 dark:bg-gray-500/20 text-gray-700 dark:text-gray-300">
                        <Clock className="w-3 h-3" />
                        {format(parseISO(selectedItem.data.dueDate), 'PPP', { locale: es })}
                      </div>
                    )}
                  </div>
                </div>
                {selectedItem.data.description && (
                  <div className="p-5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">
                      <AlignLeft className="w-3.5 h-3.5" /> Descripción
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-300">{selectedItem.data.description}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
