'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import ChatPanel from '@/components/ChatPanel';
import KanbanBoard from '@/components/KanbanBoard';
import NotesView from '@/components/NotesView';
import CalendarView from '@/components/CalendarView';
import TourOverlay from '@/components/TourOverlay';
import { Project, ChatMessage, KanbanTask } from '@/types';
import { LayoutDashboard, MessageSquare, Calendar, Sun, Moon, Globe, Star, Briefcase, Layers, Activity, Folder, Plus, Menu, X as CloseIcon } from 'lucide-react';
import confetti from 'canvas-confetti';

type ActiveTab = 'kanban' | 'notes' | 'calendar';

// Pre-applied filter payload from AI navigate actions
interface NavFilters {
  dueDate?: string;
  priority?: string;
  category?: string;
  show?: 'all' | 'events' | 'tasks';
  highlightNoteId?: string;
}

const PROJECT_ICONS: Record<string, React.ElementType> = {
  star: Star, briefcase: Briefcase, layers: Layers, activity: Activity,
  folder: Folder, globe: Globe,
};

function ProjectIcon({ icon, className }: { icon?: string; className?: string }) {
  const Icon = (icon && PROJECT_ICONS[icon]) || Folder;
  return <Icon className={className} />;
}

const WELCOME_MESSAGES: ChatMessage[] = [
  {
    id: '1',
    text: '¡Hola! Soy Thaliba, tu organizador inteligente de proyectos. 🚀\n\nCuéntame sobre tu primer proyecto. Por ejemplo: "Tengo un restaurante llamado El Sabor, necesito organizar las tareas del rediseño de menú y la campaña de redes sociales."',
    sender: 'ai',
    timestamp: new Date().toISOString()
  }
];

export default function Home() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('notes');
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('__global__');
  const [messages, setMessages] = useState<ChatMessage[]>(WELCOME_MESSAGES);
  const [isLoading, setIsLoading] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [notifications, setNotifications] = useState<{ id: string; message: string }[]>([]);
  const [navFilters, setNavFilters] = useState<NavFilters | null>(null);
  const [showTour, setShowTour] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  // Initialize theme, tour & Load Data
  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    
    // Load from localStorage
    try {
      const savedProjects = localStorage.getItem('thaliba_projects');
      const savedMessages = localStorage.getItem('thaliba_messages');
      const savedActiveProject = localStorage.getItem('thaliba_active_project');
      const savedTab = localStorage.getItem('thaliba_active_tab');

      if (savedProjects) {
        const parsed = JSON.parse(savedProjects);
        if (parsed.length > 0) setProjects(parsed);
      }
      if (savedMessages) {
        setMessages(JSON.parse(savedMessages));
      }
      if (savedActiveProject) {
        setActiveProjectId(savedActiveProject);
      }
      if (savedTab) {
        setActiveTab(savedTab as ActiveTab);
      }
    } catch (e) {
      console.error('Error loading data from localStorage:', e);
    }

    setIsLoaded(true);

    const completed = localStorage.getItem('thaliba_tour_done');
    if (!completed) {
      setTimeout(() => setShowTour(true), 800);
    }
  }, []);

  // Save Data automatically
  useEffect(() => {
    if (!isLoaded) return;
    
    try {
      localStorage.setItem('thaliba_projects', JSON.stringify(projects));
      localStorage.setItem('thaliba_messages', JSON.stringify(messages));
      localStorage.setItem('thaliba_active_project', activeProjectId);
      localStorage.setItem('thaliba_active_tab', activeTab);
    } catch (e) {
      console.error('Error saving data to localStorage:', e);
    }
  }, [projects, messages, activeProjectId, activeTab, isLoaded]);

  const completeTour = () => {
    setShowTour(false);
    localStorage.setItem('thaliba_tour_done', '1');
  };

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark');
      setIsDark(false);
    } else {
      document.documentElement.classList.add('dark');
      setIsDark(true);
    }
  };

  // Active project (supports __global__)
  const activeProject = useMemo(() => {
    if (activeProjectId === '__global__') {
      return {
        id: '__global__',
        name: 'Vista Global',
        tasks: projects.flatMap(p => p.tasks.map(t => ({ ...t, _projectName: p.name } as KanbanTask & { _projectName: string }))),
        notes: projects.flatMap(p => p.notes),
        events: projects.flatMap(p => p.events || []),
        icon: 'globe',
      };
    }
    return projects.find(p => p.id === activeProjectId) || null;
  }, [projects, activeProjectId]);

  // Notifications for upcoming/overdue tasks
  useEffect(() => {
    if (!activeProject || activeProjectId === '__global__') return;
    const now = new Date();
    const twoDays = new Date(now.getTime() + 48 * 60 * 60 * 1000);
    const alerts: { id: string; message: string }[] = [];
    activeProject.tasks.forEach(task => {
      if (task.dueDate && task.status !== 'done') {
        const d = new Date(task.dueDate);
        if (d < twoDays && d > now) alerts.push({ id: `near-${task.id}`, message: `La tarea "${task.title}" vence pronto.` });
        else if (d < now) alerts.push({ id: `past-${task.id}`, message: `La tarea "${task.title}" está vencida.` });
      }
    });
    setNotifications(alerts);
  }, [activeProject, activeProjectId]);

  const removeNotification = (id: string) => setNotifications(prev => prev.filter(n => n.id !== id));

  const handleSendMessage = async (text: string) => {
    const newMessage: ChatMessage = { id: Date.now().toString(), text, sender: 'user', timestamp: new Date().toISOString() };
    setMessages(prev => [...prev, newMessage]);
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, projects, activeProjectId })
      });
      if (!response.ok) throw new Error('Network error');
      const data = await response.json();

      const targetProjectName = data.projectName;
      const targetProjectId = targetProjectName
        ? targetProjectName.toLowerCase().replace(/\s+/g, '-')
        : (activeProjectId === '__global__' ? undefined : activeProjectId);

      // Handle navigate action
      const navigateAction = (data.aiActions || []).find((a: any) => a.action === 'navigate');

      setProjects(prevProjects => {
        const newTasks = data.newTasks || [];
        const newNotes = data.newNotes || [];
        const newEvents = data.newEvents || [];

        // If no new content and no project name, just return
        if (newTasks.length === 0 && newNotes.length === 0 && newEvents.length === 0 && !targetProjectName && (data.aiActions || []).length === 0) {
          return prevProjects;
        }

        const effectiveProjectId = targetProjectId || activeProjectId;
        
        // If we are in global view and AI didn't specify a project name,
        // and there's new content, we need to decide where it goes.
        // Fallback to a "General" project if we can't determine one.
        let finalProjectId = effectiveProjectId;
        let finalProjectName = targetProjectName;

        if (finalProjectId === '__global__') {
          if (newTasks.length > 0 || newNotes.length > 0 || newEvents.length > 0) {
            finalProjectId = 'general';
            finalProjectName = 'General';
          } else {
            // Only actions like navigate, return
            return prevProjects;
          }
        }

        const existingIdx = prevProjects.findIndex(
          p => p.id === finalProjectId || (finalProjectName && p.name.toLowerCase() === finalProjectName.toLowerCase())
        );

        if (existingIdx >= 0) {
          const updated = [...prevProjects];
          let updatedTasks = [...updated[existingIdx].tasks];

          (data.aiActions || []).forEach((action: any) => {
            if (action.action === 'delete_task') {
              updatedTasks = updatedTasks.filter(t => t.id !== action.taskId);
            } else if (action.action === 'update_task') {
              updatedTasks = updatedTasks.map(t => {
                if (t.id === action.taskId) {
                  if (action.status === 'done' && t.status !== 'done') {
                    setTimeout(() => confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } }), 300);
                  }
                  return { ...t, status: action.status };
                }
                return t;
              });
            }
          });
          updated[existingIdx] = {
            ...updated[existingIdx],
            tasks: [...updatedTasks, ...newTasks],
            notes: [...updated[existingIdx].notes, ...newNotes],
            events: [...(updated[existingIdx].events || []), ...newEvents],
          };
          return updated;
        } else if (finalProjectName) {
          const icons = ['briefcase', 'star', 'layers', 'activity', 'folder'];
          return [...prevProjects, {
            id: finalProjectId || finalProjectName.toLowerCase().replace(/\s+/g, '-'),
            name: finalProjectName,
            tasks: newTasks,
            notes: newNotes,
            events: newEvents,
            icon: icons[prevProjects.length % icons.length],
          }];
        }
        return prevProjects;
      });

      // Handle navigation from AI
      if (navigateAction) {
        const navProjId = navigateAction.projectId === '__global__' ? '__global__'
          : navigateAction.projectId;

        setActiveProjectId(navProjId || targetProjectId || activeProjectId);
        if (navigateAction.tab) setActiveTab(navigateAction.tab as ActiveTab);
        setNavFilters(navigateAction.filters || null);
        if (navigateAction.highlightNoteId) {
          setNavFilters(f => ({ ...f, highlightNoteId: navigateAction.highlightNoteId }));
        }
      } else if (targetProjectId && targetProjectId !== activeProjectId) {
        setActiveProjectId(targetProjectId);
        // Auto-switch tab based on content type
        if (data.newTasks?.length) setActiveTab('kanban');
        else if (data.newEvents?.length) setActiveTab('calendar');
        else if (data.newNotes?.length) setActiveTab('notes');
      } else {
        // No project change — just update tab if new content
        if (data.newTasks?.length) setActiveTab('kanban');
        else if (data.newEvents?.length) setActiveTab('calendar');
        else if (data.newNotes?.length) setActiveTab('notes');
      }

      if (data.reply) {
        setMessages(prev => [...prev, { id: Date.now().toString(), text: data.reply, sender: 'ai', timestamp: new Date().toISOString() }]);
      }
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { id: Date.now().toString(), text: 'Ocurrió un error al procesar tu solicitud.', sender: 'ai', timestamp: new Date().toISOString() }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateTaskStatus = useCallback((taskId: string, newStatus: import('@/types').TaskStatus) => {
    if (newStatus === 'done') {
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    }
    setProjects(prevProjects => {
      // In global view, find the project that owns this task
      const ownerIdx = prevProjects.findIndex(p => p.tasks.some(t => t.id === taskId));
      if (ownerIdx < 0) return prevProjects;
      return prevProjects.map((proj, idx) => {
        if (idx !== ownerIdx) return proj;
        return { ...proj, tasks: proj.tasks.map(t => t.id === taskId ? { ...t, status: newStatus } : t) };
      });
    });
  }, []);

  // Task count badges
  const taskCounts = useMemo(() => {
    const proj = activeProject;
    if (!proj) return { kanban: 0, notes: 0, calendar: 0 };
    const kanban = proj.tasks.filter(t => t.status !== 'done').length;
    const notes = proj.notes.length;
    const calendar = proj.tasks.filter(t => t.dueDate).length + (proj.events?.length || 0);
    return { kanban, notes, calendar };
  }, [activeProject]);

  const tabClass = (tab: ActiveTab) =>
    `flex items-center gap-2 px-4 py-1.5 rounded-md transition-all font-medium text-sm relative ${activeTab === tab ? 'bg-white dark:bg-[#2d2d2d] text-[var(--color-primary)] shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'}`;

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-white dark:bg-[#1e1e1e] relative">
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Left Panel: Sidebar / Chat */}
      <div 
        id="tour-sidebar" 
        className={`fixed lg:static inset-y-0 left-0 w-[300px] lg:w-[320px] xl:w-[380px] flex flex-col h-full shrink-0 border-r border-black/5 dark:border-white/10 bg-[#fafafa] dark:bg-[#252526] z-50 lg:z-20 transition-transform duration-300 ease-in-out
          ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="lg:hidden p-4 flex justify-end border-b border-black/5 dark:border-white/10">
          <button onClick={() => setIsSidebarOpen(false)} className="p-2 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-gray-500">
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>
        {/* Global View button at top of sidebar */}
        <div className="px-4 pt-4 pb-2 border-b border-black/5 dark:border-white/10 flex flex-col gap-1">
          <button
            id="tour-global-view"
            onClick={() => { setActiveProjectId('__global__'); setNavFilters(null); }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold transition-all
              ${activeProjectId === '__global__'
                ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)]'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#333]'
              }`}
          >
            <Globe className={`w-4 h-4 ${activeProjectId === '__global__' ? 'text-[var(--color-primary)]' : ''}`} />
            Vista Global
            <span className="ml-auto text-[10px] font-bold bg-gray-200 dark:bg-[#444] text-gray-500 dark:text-gray-400 rounded-full px-1.5 py-0.5">
              {projects.reduce((a, p) => a + p.tasks.filter(t => t.status !== 'done').length, 0)}
            </span>
          </button>

          {/* Projects list */}
          {/* {projects.length > 0 && (
            <div className="mt-1 space-y-0.5">
              <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider px-1 mt-1 mb-1">Proyectos</p>
              {projects.map(p => (
                <button
                  key={p.id}
                  onClick={() => { setActiveProjectId(p.id); setNavFilters(null); }}
                  className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-sm transition-all
                    ${activeProjectId === p.id
                      ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)] font-semibold'
                      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#333] font-medium'
                    }`}
                >
                  <ProjectIcon icon={p.icon} className="w-4 h-4 shrink-0" />
                  <span className="truncate">{p.name}</span>
                  {p.tasks.filter(t => t.status !== 'done').length > 0 && (
                    <span className="ml-auto text-[10px] font-bold bg-gray-200 dark:bg-[#444] text-gray-500 dark:text-gray-400 rounded-full px-1.5 py-0.5">
                      {p.tasks.filter(t => t.status !== 'done').length}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )} */}
        </div>

        <ChatPanel
          messages={messages}
          onSendMessage={handleSendMessage}
          isLoading={isLoading}
          projects={projects}
          activeProjectId={activeProjectId}
          onSelectProject={id => { setActiveProjectId(id); setNavFilters(null); setIsSidebarOpen(false); }}
        />

        {/* Reset Data Button */}
        <div className="p-4 border-t border-black/5 dark:border-white/10 bg-white/50 dark:bg-black/20">
          <button
            onClick={() => {
              if (confirm('¿Estás seguro de que quieres borrar todos los datos? Esta acción no se puede deshacer.')) {
                localStorage.clear();
                window.location.reload();
              }
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors border border-red-200 dark:border-red-900/30"
          >
            <CloseIcon className="w-3.5 h-3.5" />
            Borrar todos los datos
          </button>
        </div>
      </div>

      {/* Floating Notifications */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 pointer-events-none">
        {notifications.map(notif => (
          <div key={notif.id} className="bg-white dark:bg-[#2d2d2d] border-l-4 border-orange-500 shadow-xl rounded-r-lg px-4 py-3 flex items-center justify-between min-w-[300px] pointer-events-auto">
            <div className="flex items-center gap-3">
              <span className="text-xl leading-none">⚠️</span>
              <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{notif.message}</p>
            </div>
            <button onClick={() => removeNotification(notif.id)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors ml-4">×</button>
          </div>
        ))}
      </div>

      {/* Right Panel: Dashboard Canvas */}
      <div className="flex-1 flex flex-col min-h-0 bg-white dark:bg-[#1e1e1e]">
        <div className="flex flex-col flex-1 min-h-0 w-full">
          {/* Header */}
          <div className="h-[60px] lg:h-[70px] shrink-0 border-b border-black/5 dark:border-white/10 flex items-center px-4 lg:px-6 gap-3 lg:gap-4 bg-white dark:bg-[#252526]">
            {/* Mobile Menu Button */}
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 -ml-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-gray-600 dark:text-gray-400 lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              {activeProject && (
                <ProjectIcon icon={activeProject.icon} className="w-5 h-5 text-[var(--color-primary)] shrink-0" />
              )}
              <h1 className="text-sm lg:text-lg font-semibold text-gray-800 dark:text-gray-100 truncate">
                {activeProject?.name || 'Thaliba'}
              </h1>
            </div>

            <button
              onClick={toggleTheme}
              className="p-2 rounded-md cursor-pointer hover:bg-black/5 dark:hover:bg-white/10 text-gray-600 dark:text-gray-400 transition-colors"
              title="Alternar Tema"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="flex-1" />

            {/* Tab switcher */}
            <div className="bg-gray-100 dark:bg-[#1e1e1e] p-1 rounded-lg flex items-center border border-black/5 dark:border-white/5 gap-0.5">
              <button id="tour-tab-notes" onClick={() => setActiveTab('notes')} className={tabClass('notes')}>
                <MessageSquare className="w-4 h-4" />
                <span className="hidden sm:inline">Notas</span>
                {taskCounts.notes > 0 && (
                  <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 ${activeTab === 'notes' ? 'bg-[var(--color-primary)]/20 text-[var(--color-primary)]' : 'bg-gray-200 dark:bg-[#444] text-gray-500 dark:text-gray-400'}`}>
                    {taskCounts.notes}
                  </span>
                )}
              </button>
              <button id="tour-tab-kanban" onClick={() => { setActiveTab('kanban'); if (navFilters?.dueDate) setNavFilters(null); }} className={tabClass('kanban')}>
                <LayoutDashboard className="w-4 h-4" />
                <span className="hidden sm:inline">Kanban</span>
                {taskCounts.kanban > 0 && (
                  <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 ${activeTab === 'kanban' ? 'bg-[var(--color-primary)]/20 text-[var(--color-primary)]' : 'bg-gray-200 dark:bg-[#444] text-gray-500 dark:text-gray-400'}`}>
                    {taskCounts.kanban}
                  </span>
                )}
              </button>
              <button id="tour-tab-calendar" onClick={() => setActiveTab('calendar')} className={tabClass('calendar')}>
                <Calendar className="w-4 h-4" />
                <span className="hidden sm:inline">Calendario</span>
                {taskCounts.calendar > 0 && (
                  <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 ${activeTab === 'calendar' ? 'bg-[var(--color-primary)]/20 text-[var(--color-primary)]' : 'bg-gray-200 dark:bg-[#444] text-gray-500 dark:text-gray-400'}`}>
                    {taskCounts.calendar}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 overflow-y-auto relative bg-[#fdfdfd] dark:bg-[#1e1e1e]">
            {!activeProject || projects.length === 0 ? (
              // Empty welcome state
              <div className="min-h-full flex flex-col items-center justify-center p-6 py-10 lg:p-10 text-center">
                <div className="w-14 h-14 bg-[var(--color-primary)]/10 text-[var(--color-primary)] rounded-2xl flex items-center justify-center mb-5 shadow-sm shrink-0">
                  <Plus className="w-7 h-7" />
                </div>
                <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-2">
                  Bienvenido a Thaliba
                </h2>
                <p className="text-gray-500 dark:text-gray-400 mb-8 max-w-md leading-relaxed">
                  Cuéntale a la IA sobre tu primer proyecto en el chat de la izquierda. La IA creará el proyecto y organizará toda la información automáticamente.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl w-full">
                  {[
                    { icon: '📋', label: 'Notas organizadas', desc: 'Credenciales, contactos, acuerdos' },
                    { icon: '🗂', label: 'Kanban automático', desc: 'Tareas categorizadas y priorizadas' },
                    { icon: '🗓', label: 'Calendario inteligente', desc: 'Eventos y fechas límite organizados' },
                  ].map(item => (
                    <div key={item.label} className="flex flex-col items-center gap-1.5 p-4 bg-white dark:bg-[#252526] rounded-xl border border-gray-200 dark:border-[#333] shadow-sm">
                      <span className="text-xl">{item.icon}</span>
                      <p className="font-semibold text-gray-800 dark:text-gray-200 text-xs">{item.label}</p>
                      <p className="text-[10px] text-gray-500 dark:text-gray-400 text-center">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : activeTab === 'notes' ? (
              <NotesView notes={activeProject.notes} highlightNoteId={navFilters?.highlightNoteId} />
            ) : activeTab === 'calendar' ? (
              <CalendarView
                tasks={activeProject.tasks}
                events={activeProject.events || []}
                projectName={activeProject.name}
                initialFilters={navFilters ? { show: navFilters.show, category: navFilters.category } : undefined}
              />
            ) : (
              <KanbanBoard
                tasks={activeProject.tasks}
                onUpdateTaskStatus={handleUpdateTaskStatus}
                isGlobalView={activeProjectId === '__global__'}
                initialFilters={navFilters ? {
                  dueDate: navFilters.dueDate,
                  priority: navFilters.priority,
                  category: navFilters.category,
                } : undefined}
              />
            )}
          </div>
        </div>
      </div>

      {/* Tour Overlay */}
      {showTour && <TourOverlay onComplete={completeTour} />}
    </div>
  );
}
