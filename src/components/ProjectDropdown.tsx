import { useState, useRef, useEffect } from 'react';
import { Project } from '@/types';
import { ChevronDown, Folder, Briefcase, Star, Layers, Activity } from 'lucide-react';

interface ProjectDropdownProps {
  projects: Project[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
}

export const getIconForProject = (iconName?: string) => {
  switch (iconName) {
    case 'briefcase': return <Briefcase className="w-4 h-4" />;
    case 'star': return <Star className="w-4 h-4" />;
    case 'layers': return <Layers className="w-4 h-4" />;
    case 'activity': return <Activity className="w-4 h-4" />;
    default: return <Folder className="w-4 h-4" />;
  }
};

export default function ProjectDropdown({ projects, activeProjectId, onSelectProject }: ProjectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeProject = projects.find(p => p.id === activeProjectId) || projects[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!activeProject) return null;

  return (
    <div className="relative w-full" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-3 rounded-md bg-white hover:bg-gray-50 dark:bg-[#2d2d2d] dark:hover:bg-[#333333] border border-gray-200 dark:border-[#3a3a3a] transition-all outline-none"
      >
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded-md bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
            {getIconForProject(activeProject?.icon)}
          </div>
          <span className="font-medium text-gray-800 dark:text-gray-100 truncate">
            {activeProject?.name}
          </span>
        </div>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 p-2 rounded-md bg-white dark:bg-[#2d2d2d] border border-gray-200 dark:border-[#3a3a3a] shadow-lg z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider px-3 py-2">
            Proyectos Activos
          </div>
          <div className="max-h-[200px] overflow-y-auto space-y-1">
            {projects.map((project) => (
              <button
                key={project.id}
                onClick={() => {
                  onSelectProject(project.id);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center gap-3 p-2.5 rounded-md transition-colors outline-none
                  ${activeProjectId === project.id 
                    ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)]' 
                    : 'hover:bg-gray-50 dark:hover:bg-[#333333] text-gray-600 dark:text-gray-300'
                  }`}
              >
                <div className={`p-1.5 rounded-md ${activeProjectId === project.id ? 'bg-[var(--color-primary)]/20 text-[var(--color-primary)]' : 'bg-gray-100 dark:bg-[#3a3a3a] text-gray-500'}`}>
                  {getIconForProject(project.icon)}
                </div>
                <span className="font-medium text-sm truncate">{project.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
