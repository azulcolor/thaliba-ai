import { useState, useMemo, useEffect, useRef } from 'react';
import { ProjectNote } from '@/types';
import { FileText, Calendar, Key, Link as LinkIcon, Database, Users, AlignLeft, Filter, ChevronDown, X } from 'lucide-react';
import { parseISO, isAfter, subDays } from 'date-fns';

interface NotesViewProps {
  notes: ProjectNote[];
  highlightNoteId?: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  marketing:  'bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300',
  tech:       'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
  design:     'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300',
  finance:    'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300',
  operations: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  content:    'bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-300',
  legal:      'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  general:    'bg-gray-100 text-gray-600 dark:bg-gray-500/20 dark:text-gray-400',
};

export default function NotesView({ notes, highlightNoteId }: NotesViewProps) {
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterIcon, setFilterIcon] = useState('all');
  const [filterDate, setFilterDate] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const highlightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (highlightNoteId && highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightNoteId]);

  const getNoteIcon = (iconStr?: string) => {
    switch (iconStr) {
      case 'key':      return <Key      className="w-5 h-5 text-yellow-500" />;
      case 'link':     return <LinkIcon className="w-5 h-5 text-blue-500"   />;
      case 'database': return <Database className="w-5 h-5 text-purple-500" />;
      case 'users':    return <Users    className="w-5 h-5 text-green-500"  />;
      case 'file':     return <FileText className="w-5 h-5 text-gray-400 dark:text-gray-500" />;
      default:         return <AlignLeft className="w-5 h-5 text-[var(--color-primary)]" />;
    }
  };

  const availableCategories = useMemo(() => {
    return Array.from(new Set(notes.map(n => n.category).filter(Boolean))) as string[];
  }, [notes]);

  const filteredNotes = useMemo(() => {
    let result = [...notes];
    if (filterCategory !== 'all') result = result.filter(n => n.category === filterCategory);
    if (filterIcon !== 'all')     result = result.filter(n => (n.icon || 'default') === filterIcon);
    if (filterDate !== 'all') {
      const now = new Date();
      result = result.filter(n => {
        if (!n.date) return true;
        // Notes use 'dd/MM/yyyy', parse roughly
        const parts = n.date.split('/');
        if (parts.length !== 3) return true;
        const d = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
        if (filterDate === '7d')  return isAfter(d, subDays(now, 7));
        if (filterDate === '30d') return isAfter(d, subDays(now, 30));
        if (filterDate === 'old') return !isAfter(d, subDays(now, 30));
        return true;
      });
    }
    return result;
  }, [notes, filterCategory, filterIcon, filterDate]);

  const activeCount = [filterCategory, filterIcon, filterDate].filter(f => f !== 'all').length;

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
    <div className="flex flex-col overflow-y-auto h-full">
      {/* Header + Filters */}
      <div className="shrink-0 px-6 pt-6 pb-2">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
              <FileText className="w-5 h-5" />
            </div>
            <h2 className="text-base sm:text-xl font-bold text-gray-800 dark:text-gray-100">Notas e Información</h2>
          </div>
          {notes.length > 0 && (
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors
                ${showFilters || activeCount > 0
                  ? 'bg-[var(--color-primary)]/10 border-[var(--color-primary)]/30 text-[var(--color-primary)]'
                  : 'border-gray-200 dark:border-[#444] text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-[#333]'
                }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Filtros
              {activeCount > 0 && (
                <span className="bg-[var(--color-primary)] text-white rounded-full w-4 h-4 text-[10px] flex items-center justify-center">
                  {activeCount}
                </span>
              )}
            </button>
          )}
        </div>

        {(showFilters && notes.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 mb-4 p-3 bg-gray-50 dark:bg-[#252526] rounded-xl border border-gray-200 dark:border-[#333]">
            {availableCategories.length > 0 && (
              <SelectFilter
                label="Categoría"
                value={filterCategory}
                onChange={setFilterCategory}
                options={availableCategories.map(c => ({ value: c, label: c.charAt(0).toUpperCase() + c.slice(1) }))}
              />
            )}
            <SelectFilter
              label="Tipo"
              value={filterIcon}
              onChange={setFilterIcon}
              options={[
                { value: 'key',      label: '🔑 Credenciales' },
                { value: 'link',     label: '🔗 Links'        },
                { value: 'database', label: '🗄️ Bases de datos' },
                { value: 'users',    label: '👥 Contactos'   },
                { value: 'file',     label: '📄 Documentos'  },
                { value: 'default',  label: '📋 General'     },
              ]}
            />
            <SelectFilter
              label="Fecha"
              value={filterDate}
              onChange={setFilterDate}
              options={[
                { value: '7d',  label: 'Últimos 7 días'  },
                { value: '30d', label: 'Últimos 30 días' },
                { value: 'old', label: 'Más antiguas'    },
              ]}
            />
            {activeCount > 0 && (
              <button
                onClick={() => { setFilterCategory('all'); setFilterIcon('all'); setFilterDate('all'); }}
                className="text-xs text-red-500 hover:text-red-600 font-medium px-2 py-1 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Limpiar
              </button>
            )}
            <span className="ml-auto text-xs text-gray-400 dark:text-gray-500">
              {filteredNotes.length} de {notes.length} notas
            </span>
          </div>
        )}
      </div>

      {/* Notes grid */}
      <div className="flex-1 px-6 pb-6">
        {notes.length === 0 ? (
          <div className="text-center py-20 px-6 rounded-2xl border border-dashed border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#252526]">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gray-200 dark:bg-[#333] mb-4 text-gray-400">
              <AlignLeft className="w-6 h-6" />
            </div>
            <p className="text-gray-800 dark:text-gray-200 font-medium text-lg">No hay notas para este proyecto todavía.</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 max-w-md mx-auto">
              Dile a la IA algo como "Guarda estas credenciales de acceso" o "Toma esta nota de la reunión" y aparecerán organizadas aquí.
            </p>
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="text-center py-20 px-6 rounded-2xl border border-dashed border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#252526]">
            <p className="text-gray-700 dark:text-gray-300 font-medium">Ninguna nota coincide con los filtros activos.</p>
            <button
              onClick={() => { setFilterCategory('all'); setFilterIcon('all'); setFilterDate('all'); }}
              className="mt-3 text-sm text-[var(--color-primary)] hover:underline"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredNotes.map((note) => (
              <div
                key={note.id}
                ref={note.id === highlightNoteId ? highlightRef : undefined}
                className={`group flex flex-col bg-white dark:bg-[#252526] rounded-xl border shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden ${note.id === highlightNoteId ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/30 animate-pulse' : 'border-gray-200 dark:border-[#333]'}`}
              >
                {/* Card Header */}
                <div className="p-5 border-b border-gray-100 dark:border-[#333] flex items-start gap-4 bg-gray-50/50 dark:bg-[#1e1e1e]/50">
                  <div className="mt-0.5 p-2 rounded-md bg-white dark:bg-[#2d2d2d] shadow-sm border border-gray-100 dark:border-[#3a3a3a]">
                    {getNoteIcon(note.icon)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-800 dark:text-gray-100 leading-tight line-clamp-2">
                      {note.title || 'Nota sin título'}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{note.date}</span>
                    </div>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-5 flex-1 bg-white dark:bg-[#252526]">
                  {note.category && (
                    <span className={`inline-block text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded mb-3 ${CATEGORY_COLORS[note.category] || CATEGORY_COLORS.general}`}>
                      {note.category}
                    </span>
                  )}
                  <div className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
                    {note.content.split('\n').map((line, i) => (
                      <span key={i} className={line.trim().startsWith('-') ? 'block pl-2 mb-1' : 'block mb-2'}>
                        {line}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
