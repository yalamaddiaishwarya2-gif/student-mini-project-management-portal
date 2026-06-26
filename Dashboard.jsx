import React, { useState, useEffect, useCallback } from 'react';
import { 
  Plus, Search, Filter, ArrowUpDown, Edit, Trash2, 
  Moon, Sun, Database, Calendar, ListTodo, 
  PlayCircle, CheckCircle2, Clock, FolderKanban,
  AlertTriangle, Folder, Loader2, ChevronRight, Check
} from 'lucide-react';
import api from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useToast } from './common/Toast';
import Modal from './common/Modal';

export default function Dashboard() {
  const { darkMode, toggleDarkMode } = useTheme();
  const toast = useToast();

  // Core Data States
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState({
    databaseType: 'in-memory',
    totalProjects: 0,
    totalTasks: 0,
    pendingTasks: 0,
    inProgressTasks: 0,
    completedTasks: 0
  });

  // UI States
  const [selectedProjectId, setSelectedProjectId] = useState(''); // Empty string means "All Projects"
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(''); // Empty string means "All Statuses"
  const [sortBy, setSortBy] = useState('newest'); // "newest" or "oldest"
  const [loading, setLoading] = useState(true);

  // Modals Open/Close States
  const [isProjModalOpen, setIsProjModalOpen] = useState(false);
  const [projModalMode, setProjModalMode] = useState('create'); // 'create' or 'edit'
  const [currentProject, setCurrentProject] = useState({ title: '', description: '' });

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskModalMode, setTaskModalMode] = useState('create'); // 'create' or 'edit'
  const [currentTask, setCurrentTask] = useState({
    projectId: '',
    title: '',
    description: '',
    status: 'pending',
    priority: 'medium',
    dueDate: ''
  });

  // Confirmation Modal States
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [confirmConfig, setConfirmConfig] = useState({
    type: 'task', // 'task' or 'project'
    id: '',
    title: '',
    message: ''
  });

  // Error States
  const [formErrors, setFormErrors] = useState({});

  // -----------------------------------------
  // 1. DATA FETCHING METHODS
  // -----------------------------------------
  const fetchStats = useCallback(async () => {
    try {
      const response = await api.get('/stats');
      if (response.success) {
        setStats(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  }, []);

  const fetchProjects = useCallback(async () => {
    try {
      const response = await api.get('/projects');
      if (response.success) {
        setProjects(response.data);
      }
    } catch (error) {
      toast.error(error.message || 'Could not fetch projects.');
    }
  }, [toast]);

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (selectedProjectId) params.projectId = selectedProjectId;
      if (statusFilter) params.status = statusFilter;
      if (searchQuery) params.search = searchQuery;
      if (sortBy) params.sortBy = sortBy;

      const response = await api.get('/tasks', { params });
      if (response.success) {
        setTasks(response.data);
      }
    } catch (error) {
      toast.error(error.message || 'Could not fetch tasks.');
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, statusFilter, searchQuery, sortBy, toast]);

  // Combined Initial Load & Auto-Refresh
  useEffect(() => {
    const initData = async () => {
      await fetchProjects();
      await fetchTasks();
      await fetchStats();
    };
    initData();
  }, [selectedProjectId, statusFilter, sortBy, fetchProjects, fetchTasks, fetchStats]);

  // Debounced search trigger
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchTasks();
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, fetchTasks]);

  const refreshDashboard = async () => {
    await fetchProjects();
    await fetchTasks();
    await fetchStats();
  };

  // -----------------------------------------
  // 2. PROJECT OPERATIONS
  // -----------------------------------------
  const openCreateProjectModal = () => {
    setProjModalMode('create');
    setCurrentProject({ title: '', description: '' });
    setFormErrors({});
    setIsProjModalOpen(true);
  };

  const openEditProjectModal = (proj, e) => {
    e.stopPropagation(); // Avoid selecting the project
    setProjModalMode('edit');
    setCurrentProject({ id: proj.id, title: proj.title, description: proj.description });
    setFormErrors({});
    setIsProjModalOpen(true);
  };

  const handleProjectSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!currentProject.title || currentProject.title.trim() === '') {
      errors.title = 'Project title is required.';
    } else if (currentProject.title.length < 3) {
      errors.title = 'Title must be at least 3 characters.';
    } else if (currentProject.title.length > 100) {
      errors.title = 'Title cannot exceed 100 characters.';
    }
    
    if (currentProject.description && currentProject.description.length > 500) {
      errors.description = 'Description cannot exceed 500 characters.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    try {
      if (projModalMode === 'create') {
        const res = await api.post('/projects', currentProject);
        if (res.success) {
          toast.success('Project created successfully!');
          setIsProjModalOpen(false);
          refreshDashboard();
          setSelectedProjectId(res.data.id); // Auto-select newly created project
        }
      } else {
        const res = await api.put(`/projects/${currentProject.id}`, currentProject);
        if (res.success) {
          toast.success('Project updated successfully!');
          setIsProjModalOpen(false);
          refreshDashboard();
        }
      }
    } catch (err) {
      toast.error(err.message || 'Error processing project request.');
    }
  };

  const triggerDeleteProject = (proj, e) => {
    e.stopPropagation();
    setConfirmConfig({
      type: 'project',
      id: proj.id,
      title: 'Delete Project?',
      message: `Are you sure you want to delete "${proj.title}"? This will permanently delete the project and ALL of its associated tasks. This action cannot be undone.`
    });
    setIsConfirmOpen(true);
  };

  // -----------------------------------------
  // 3. TASK OPERATIONS
  // -----------------------------------------
  const openCreateTaskModal = () => {
    setTaskModalMode('create');
    setCurrentTask({
      projectId: selectedProjectId || (projects[0]?.id || ''),
      title: '',
      description: '',
      status: 'pending',
      priority: 'medium',
      dueDate: ''
    });
    setFormErrors({});
    setIsTaskModalOpen(true);
  };

  const openEditTaskModal = (task, e) => {
    e.stopPropagation();
    setTaskModalMode('edit');
    // Format date for html date input (YYYY-MM-DD)
    let formattedDate = '';
    if (task.dueDate) {
      formattedDate = new Date(task.dueDate).toISOString().split('T')[0];
    }
    
    setCurrentTask({
      id: task.id,
      projectId: typeof task.projectId === 'object' ? task.projectId.id : task.projectId,
      title: task.title,
      description: task.description || '',
      status: task.status,
      priority: task.priority,
      dueDate: formattedDate
    });
    setFormErrors({});
    setIsTaskModalOpen(true);
  };

  const handleTaskSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!currentTask.projectId) {
      errors.projectId = 'Please select a project.';
    }
    if (!currentTask.title || currentTask.title.trim() === '') {
      errors.title = 'Task title is required.';
    } else if (currentTask.title.length < 3) {
      errors.title = 'Title must be at least 3 characters.';
    } else if (currentTask.title.length > 150) {
      errors.title = 'Title cannot exceed 150 characters.';
    }

    if (currentTask.description && currentTask.description.length > 1000) {
      errors.description = 'Description cannot exceed 1000 characters.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    try {
      if (taskModalMode === 'create') {
        const res = await api.post('/tasks', currentTask);
        if (res.success) {
          toast.success('Task created successfully!');
          setIsTaskModalOpen(false);
          refreshDashboard();
        }
      } else {
        const res = await api.put(`/tasks/${currentTask.id}`, currentTask);
        if (res.success) {
          toast.success('Task updated successfully!');
          setIsTaskModalOpen(false);
          refreshDashboard();
        }
      }
    } catch (err) {
      toast.error(err.message || 'Error processing task request.');
    }
  };

  const handleQuickStatusChange = async (task, newStatus) => {
    try {
      const res = await api.put(`/tasks/${task.id}`, { status: newStatus });
      if (res.success) {
        toast.success(`Task marked as ${newStatus.replace('-', ' ')}!`);
        refreshDashboard();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update task status.');
    }
  };

  const triggerDeleteTask = (task, e) => {
    e.stopPropagation();
    setConfirmConfig({
      type: 'task',
      id: task.id,
      title: 'Delete Task?',
      message: `Are you sure you want to delete the task "${task.title}"? This action cannot be undone.`
    });
    setIsConfirmOpen(true);
  };

  // -----------------------------------------
  // 4. CONFIRMED DELETE EXECUTION
  // -----------------------------------------
  const handleConfirmedDelete = async () => {
    const { type, id } = confirmConfig;
    try {
      if (type === 'project') {
        const res = await api.delete(`/projects/${id}`);
        if (res.success) {
          toast.success('Project deleted successfully.');
          if (selectedProjectId === id) {
            setSelectedProjectId('');
          }
          setIsConfirmOpen(false);
          refreshDashboard();
        }
      } else {
        const res = await api.delete(`/tasks/${id}`);
        if (res.success) {
          toast.success('Task deleted successfully.');
          setIsConfirmOpen(false);
          refreshDashboard();
        }
      }
    } catch (err) {
      toast.error(err.message || 'Delete operation failed.');
    }
  };

  // -----------------------------------------
  // HELPER RENDERS & CLASSES
  // -----------------------------------------
  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high':
        return 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/40';
      case 'medium':
        return 'bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/40';
      default:
        return 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/40';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
      case 'in-progress':
        return <PlayCircle className="w-5 h-5 text-amber-500" />;
      default:
        return <Clock className="w-5 h-5 text-slate-400 dark:text-slate-500" />;
    }
  };

  const activeProjectDetails = projects.find(p => p.id === selectedProjectId);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-dark-bg text-slate-800 dark:text-slate-100 transition-colors duration-300">
      {/* 1. TOP NAVBAR */}
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-dark-card/80 backdrop-blur-md border-b border-slate-150 dark:border-dark-border transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500 text-white glow-primary">
              <FolderKanban className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 bg-clip-text text-transparent">
                StudentPortal
              </h1>
              <p className="text-xxs text-slate-400 dark:text-slate-500 font-medium">Mini Project Planner</p>
            </div>
          </div>

          {/* Database & Theme Switcher */}
          <div className="flex items-center gap-3">
            {/* Database indicator */}
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-100 dark:border-dark-border bg-slate-50/50 dark:bg-dark-bg/40 text-slate-500 dark:text-slate-400">
              <Database className="w-3.5 h-3.5 text-indigo-500 animate-pulse" />
              <span>DB: <span className="text-slate-700 dark:text-indigo-300 uppercase font-bold">{stats.databaseType}</span></span>
            </div>

            {/* Dark Mode Button */}
            <button
              onClick={toggleDarkMode}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-all focus:outline-none"
              aria-label="Toggle dark mode"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-indigo-500" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* 2. STATS OVERVIEW */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {/* Stat Card: Total */}
          <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-slate-150 dark:border-dark-border premium-card flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Total Tasks</p>
              <h3 className="text-3xl font-extrabold mt-1 text-slate-900 dark:text-white">{stats.totalTasks}</h3>
            </div>
            <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500">
              <ListTodo className="w-6 h-6" />
            </div>
          </div>

          {/* Stat Card: Pending */}
          <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-slate-150 dark:border-dark-border premium-card flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Pending</p>
              <h3 className="text-3xl font-extrabold mt-1 text-slate-900 dark:text-white">{stats.pendingTasks}</h3>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 text-slate-400 dark:text-slate-500">
              <Clock className="w-6 h-6" />
            </div>
          </div>

          {/* Stat Card: In Progress */}
          <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-slate-150 dark:border-dark-border premium-card flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">In Progress</p>
              <h3 className="text-3xl font-extrabold mt-1 text-slate-900 dark:text-white">{stats.inProgressTasks}</h3>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-500">
              <PlayCircle className="w-6 h-6" />
            </div>
          </div>

          {/* Stat Card: Completed */}
          <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-slate-150 dark:border-dark-border premium-card flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Completed</p>
              <h3 className="text-3xl font-extrabold mt-1 text-slate-900 dark:text-white">{stats.completedTasks}</h3>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </div>
        </section>

        {/* 3. CORE LAYOUT: SIDEBAR + CONTENT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* SIDEBAR: PROJECT LIST */}
          <aside className="lg:col-span-4 xl:col-span-3">
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-150 dark:border-dark-border p-5 sticky top-24">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">Mini Projects</h3>
                <button
                  onClick={openCreateProjectModal}
                  className="p-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-500 transition-all focus:outline-none"
                  title="Create New Project"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Projects List */}
              <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
                {/* "All Projects" Option */}
                <button
                  onClick={() => setSelectedProjectId('')}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-all ${
                    selectedProjectId === ''
                      ? 'bg-indigo-500 text-white shadow-md shadow-indigo-100 dark:shadow-none'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-600 dark:text-slate-350'
                  }`}
                >
                  <Folder className="w-4 h-4 shrink-0" />
                  <span className="truncate flex-1">All Projects</span>
                  <ChevronRight className="w-3.5 h-3.5 opacity-50 shrink-0" />
                </button>

                {projects.map((proj) => (
                  <div 
                    key={proj.id}
                    onClick={() => setSelectedProjectId(proj.id)}
                    className={`group w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 cursor-pointer transition-all ${
                      selectedProjectId === proj.id
                        ? 'bg-indigo-500 text-white shadow-md shadow-indigo-100 dark:shadow-none'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-600 dark:text-slate-350'
                    }`}
                  >
                    <Folder className="w-4 h-4 shrink-0" />
                    <span className="truncate flex-1">{proj.title}</span>
                    
                    {/* Action buttons (only visible on hover, or always on active/selected) */}
                    <div className={`flex gap-1 items-center shrink-0 opacity-0 group-hover:opacity-100 transition-opacity ${
                      selectedProjectId === proj.id ? 'opacity-100' : ''
                    }`}>
                      <button
                        onClick={(e) => openEditProjectModal(proj, e)}
                        className={`p-1 rounded hover:bg-white/20 focus:outline-none ${
                          selectedProjectId === proj.id ? 'text-white' : 'text-slate-400 hover:text-indigo-500'
                        }`}
                        title="Edit Project"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => triggerDeleteProject(proj, e)}
                        className={`p-1 rounded hover:bg-white/20 focus:outline-none ${
                          selectedProjectId === proj.id ? 'text-rose-200' : 'text-slate-400 hover:text-rose-500'
                        }`}
                        title="Delete Project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {projects.length === 0 && (
                  <div className="py-8 text-center border-2 border-dashed border-slate-100 dark:border-dark-border rounded-xl">
                    <p className="text-xs text-slate-400 dark:text-slate-500 font-medium px-2">No projects created yet.</p>
                  </div>
                )}
              </div>
            </div>
          </aside>

          {/* MAIN CONTENT: TASKS */}
          <section className="lg:col-span-8 xl:col-span-9">
            {/* Title & Add Task Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                  {selectedProjectId === '' ? 'All Tasks' : activeProjectDetails?.title}
                </h2>
                {selectedProjectId !== '' && activeProjectDetails?.description && (
                  <p className="text-xs text-slate-400 dark:text-slate-400 mt-1 max-w-2xl font-medium">
                    {activeProjectDetails.description}
                  </p>
                )}
              </div>

              {/* Add Task Button */}
              {projects.length > 0 && (
                <button
                  onClick={openCreateTaskModal}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-sm shadow-md shadow-indigo-100 dark:shadow-none transition-all focus:outline-none shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Task</span>
                </button>
              )}
            </div>

            {/* 4. SEARCH, FILTER & SORT CONTROLS */}
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-150 dark:border-dark-border p-4 mb-6 shadow-sm flex flex-col sm:flex-row gap-4">
              {/* Search input */}
              <div className="flex-1 relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search tasks by title or description..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-transparent focus:border-indigo-500 focus:outline-none text-sm font-medium transition-colors"
                />
              </div>

              <div className="flex flex-wrap sm:flex-nowrap gap-3">
                {/* Filter Dropdown */}
                <div className="relative shrink-0 flex-1 sm:flex-initial">
                  <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="pl-10 pr-8 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-transparent focus:border-indigo-500 focus:outline-none text-sm font-semibold transition-colors appearance-none cursor-pointer w-full"
                  >
                    <option value="" className="dark:bg-dark-card">All Statuses</option>
                    <option value="pending" className="dark:bg-dark-card">Pending</option>
                    <option value="in-progress" className="dark:bg-dark-card">In Progress</option>
                    <option value="completed" className="dark:bg-dark-card">Completed</option>
                  </select>
                </div>

                {/* Sort Dropdown */}
                <div className="relative shrink-0 flex-1 sm:flex-initial">
                  <ArrowUpDown className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="pl-10 pr-8 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-transparent focus:border-indigo-500 focus:outline-none text-sm font-semibold transition-colors appearance-none cursor-pointer w-full"
                  >
                    <option value="newest" className="dark:bg-dark-card">Newest First</option>
                    <option value="oldest" className="dark:bg-dark-card">Oldest First</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 5. TASKS LIST / GRID */}
            {loading ? (
              // Loading Skeleton State
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="bg-white dark:bg-dark-card rounded-2xl border border-slate-100 dark:border-dark-border p-5 space-y-4 shadow-sm">
                    <div className="flex justify-between items-center">
                      <div className="w-16 h-5 rounded-md animate-shimmer" />
                      <div className="w-8 h-5 rounded-md animate-shimmer" />
                    </div>
                    <div className="space-y-2">
                      <div className="w-3/4 h-5 rounded-md animate-shimmer" />
                      <div className="w-full h-12 rounded-md animate-shimmer" />
                    </div>
                    <div className="border-t border-slate-100 dark:border-dark-border pt-4 flex justify-between items-center">
                      <div className="w-20 h-4 rounded animate-shimmer" />
                      <div className="w-16 h-8 rounded-lg animate-shimmer" />
                    </div>
                  </div>
                ))}
              </div>
            ) : tasks.length > 0 ? (
              // Task Cards Grid
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {tasks.map((task) => (
                  <div 
                    key={task.id} 
                    className="bg-white dark:bg-dark-card rounded-2xl border border-slate-150 dark:border-dark-border p-5 flex flex-col justify-between shadow-sm hover:shadow-md premium-card"
                  >
                    <div>
                      {/* Top Badges */}
                      <div className="flex items-center justify-between mb-3 gap-2">
                        {/* Project title (visible when viewing "All Projects") */}
                        {selectedProjectId === '' && (
                          <span className="px-2.5 py-1 rounded-lg text-xxs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 truncate max-w-[120px]" title={task.projectId?.title}>
                            {task.projectId?.title}
                          </span>
                        )}
                        <div className="flex items-center gap-1.5 ml-auto">
                          {/* Priority */}
                          <span className={`px-2 py-0.5 rounded-md text-xxs font-extrabold uppercase border ${getPriorityColor(task.priority)}`}>
                            {task.priority}
                          </span>
                        </div>
                      </div>

                      {/* Title & Description */}
                      <h4 className="text-base font-bold text-slate-900 dark:text-white tracking-tight mb-2 line-clamp-1">
                        {task.title}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4 line-clamp-3">
                        {task.description || <span className="italic text-slate-350 dark:text-slate-600">No description provided.</span>}
                      </p>
                    </div>

                    {/* Footer / Actions */}
                    <div className="border-t border-slate-100 dark:border-dark-border pt-4 mt-auto">
                      <div className="flex items-center justify-between gap-2">
                        {/* Due date */}
                        <div className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
                          <Calendar className="w-3.5 h-3.5 shrink-0" />
                          <span className="text-xxs font-semibold">
                            {task.dueDate ? new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'No due date'}
                          </span>
                        </div>

                        {/* Status Switcher & Actions */}
                        <div className="flex items-center gap-2">
                          {/* Quick Status Toggles */}
                          <div className="flex bg-slate-50 dark:bg-dark-bg/60 p-0.5 rounded-lg border border-slate-100 dark:border-dark-border">
                            <button
                              onClick={() => handleQuickStatusChange(task, 'pending')}
                              className={`p-1 rounded-md transition-all ${
                                task.status === 'pending'
                                  ? 'bg-white dark:bg-dark-card text-slate-600 dark:text-white shadow-sm'
                                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                              }`}
                              title="Mark Pending"
                            >
                              <Clock className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleQuickStatusChange(task, 'in-progress')}
                              className={`p-1 rounded-md transition-all ${
                                task.status === 'in-progress'
                                  ? 'bg-white dark:bg-dark-card text-amber-500 shadow-sm'
                                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                              }`}
                              title="Mark In Progress"
                            >
                              <PlayCircle className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleQuickStatusChange(task, 'completed')}
                              className={`p-1 rounded-md transition-all ${
                                task.status === 'completed'
                                  ? 'bg-white dark:bg-dark-card text-emerald-500 shadow-sm'
                                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                              }`}
                              title="Mark Completed"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Edit / Delete Buttons */}
                          <div className="flex items-center gap-1 pl-1 border-l border-slate-100 dark:border-dark-border">
                            <button
                              onClick={(e) => openEditTaskModal(task, e)}
                              className="p-1.5 rounded text-slate-400 hover:text-indigo-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                              title="Edit Task"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => triggerDeleteTask(task, e)}
                              className="p-1.5 rounded text-slate-400 hover:text-rose-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                              title="Delete Task"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : projects.length === 0 ? (
              // Empty State 1: No Projects
              <div className="text-center py-16 bg-white dark:bg-dark-card rounded-2xl border border-slate-150 dark:border-dark-border p-8">
                <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-950/30 rounded-2xl flex items-center justify-center mx-auto text-indigo-500 mb-4 glow-primary">
                  <FolderKanban className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Create your first mini project!</h3>
                <p className="text-sm text-slate-400 dark:text-slate-500 mt-2 max-w-sm mx-auto font-medium">
                  Get started by defining a project directory to hold and track all your academic microtasks.
                </p>
                <button
                  onClick={openCreateProjectModal}
                  className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-sm shadow-md shadow-indigo-100 dark:shadow-none transition-all focus:outline-none"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Project</span>
                </button>
              </div>
            ) : (
              // Empty State 2: No Tasks In Selected Project
              <div className="text-center py-16 bg-white dark:bg-dark-card rounded-2xl border border-slate-150 dark:border-dark-border p-8">
                <div className="w-16 h-16 bg-slate-50 dark:bg-slate-900/55 rounded-2xl flex items-center justify-center mx-auto text-slate-400 mb-4">
                  <ListTodo className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">No tasks found</h3>
                <p className="text-sm text-slate-400 dark:text-slate-500 mt-2 max-w-sm mx-auto font-medium">
                  There are no tasks matching your search or filters. Create a new task to start tracking work!
                </p>
                <button
                  onClick={openCreateTaskModal}
                  className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-sm shadow-md shadow-indigo-100 dark:shadow-none transition-all focus:outline-none"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add First Task</span>
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* 6. PROJECT FORM MODAL (CREATE / EDIT) */}
      {isProjModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="fixed inset-0 bg-slate-900/40 dark:bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setIsProjModalOpen(false)} />
          <div className="relative w-full max-w-md bg-white dark:bg-dark-card border border-slate-150 dark:border-dark-border rounded-2xl shadow-2xl overflow-hidden z-10 p-6 transform scale-100 transition-all animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-4">
              {projModalMode === 'create' ? 'New Mini Project' : 'Edit Mini Project'}
            </h3>
            <form onSubmit={handleProjectSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">Project Title</label>
                <input
                  type="text"
                  placeholder="e.g., IoT Smart Plant System"
                  value={currentProject.title}
                  onChange={(e) => setCurrentProject({ ...currentProject, title: e.target.value })}
                  className={`w-full px-4 py-2.5 rounded-xl border bg-transparent text-sm font-medium transition-all focus:outline-none ${
                    formErrors.title 
                      ? 'border-rose-500 focus:border-rose-500' 
                      : 'border-slate-200 dark:border-dark-border focus:border-indigo-500'
                  }`}
                />
                {formErrors.title && <span className="text-xxs text-rose-500 font-bold mt-1 block">{formErrors.title}</span>}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">Description</label>
                <textarea
                  rows="4"
                  placeholder="Summarize your project goals..."
                  value={currentProject.description}
                  onChange={(e) => setCurrentProject({ ...currentProject, description: e.target.value })}
                  className={`w-full px-4 py-2.5 rounded-xl border bg-transparent text-sm font-medium transition-all focus:outline-none ${
                    formErrors.description 
                      ? 'border-rose-500 focus:border-rose-500' 
                      : 'border-slate-200 dark:border-dark-border focus:border-indigo-500'
                  }`}
                />
                {formErrors.description && <span className="text-xxs text-rose-500 font-bold mt-1 block">{formErrors.description}</span>}
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setIsProjModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-350 bg-transparent hover:bg-slate-50 dark:hover:bg-slate-850 transition-all focus:outline-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2.5 text-xs font-bold rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white shadow-md shadow-indigo-100 dark:shadow-none transition-all focus:outline-none"
                >
                  {projModalMode === 'create' ? 'Create Project' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. TASK FORM MODAL (CREATE / EDIT) */}
      {isTaskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="fixed inset-0 bg-slate-900/40 dark:bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setIsTaskModalOpen(false)} />
          <div className="relative w-full max-w-lg bg-white dark:bg-dark-card border border-slate-150 dark:border-dark-border rounded-2xl shadow-2xl overflow-hidden z-10 p-6 transform scale-100 transition-all animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-4">
              {taskModalMode === 'create' ? 'Create Task' : 'Edit Task'}
            </h3>
            <form onSubmit={handleTaskSubmit} className="space-y-4">
              {/* Project Selection */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">Project</label>
                <select
                  value={currentTask.projectId}
                  onChange={(e) => setCurrentTask({ ...currentTask, projectId: e.target.value })}
                  className={`w-full px-4 py-2.5 rounded-xl border bg-transparent text-sm font-semibold transition-all focus:outline-none cursor-pointer dark:text-white ${
                    formErrors.projectId 
                      ? 'border-rose-500 focus:border-rose-500' 
                      : 'border-slate-200 dark:border-dark-border focus:border-indigo-500'
                  }`}
                >
                  <option value="" disabled className="dark:bg-dark-card">Select a project</option>
                  {projects.map(p => (
                    <option key={p.id} value={p.id} className="dark:bg-dark-card">{p.title}</option>
                  ))}
                </select>
                {formErrors.projectId && <span className="text-xxs text-rose-500 font-bold mt-1 block">{formErrors.projectId}</span>}
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">Task Title</label>
                <input
                  type="text"
                  placeholder="e.g., Set up server routing"
                  value={currentTask.title}
                  onChange={(e) => setCurrentTask({ ...currentTask, title: e.target.value })}
                  className={`w-full px-4 py-2.5 rounded-xl border bg-transparent text-sm font-medium transition-all focus:outline-none ${
                    formErrors.title 
                      ? 'border-rose-500 focus:border-rose-500' 
                      : 'border-slate-200 dark:border-dark-border focus:border-indigo-500'
                  }`}
                />
                {formErrors.title && <span className="text-xxs text-rose-500 font-bold mt-1 block">{formErrors.title}</span>}
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">Description</label>
                <textarea
                  rows="3"
                  placeholder="Describe details of the task..."
                  value={currentTask.description}
                  onChange={(e) => setCurrentTask({ ...currentTask, description: e.target.value })}
                  className={`w-full px-4 py-2.5 rounded-xl border bg-transparent text-sm font-medium transition-all focus:outline-none ${
                    formErrors.description 
                      ? 'border-rose-500 focus:border-rose-500' 
                      : 'border-slate-200 dark:border-dark-border focus:border-indigo-500'
                  }`}
                />
                {formErrors.description && <span className="text-xxs text-rose-500 font-bold mt-1 block">{formErrors.description}</span>}
              </div>

              {/* Grid: Status, Priority, Due Date */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Status */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">Status</label>
                  <select
                    value={currentTask.status}
                    onChange={(e) => setCurrentTask({ ...currentTask, status: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-transparent text-sm font-semibold focus:border-indigo-500 focus:outline-none cursor-pointer dark:text-white"
                  >
                    <option value="pending" className="dark:bg-dark-card">Pending</option>
                    <option value="in-progress" className="dark:bg-dark-card">In Progress</option>
                    <option value="completed" className="dark:bg-dark-card">Completed</option>
                  </select>
                </div>

                {/* Priority */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">Priority</label>
                  <select
                    value={currentTask.priority}
                    onChange={(e) => setCurrentTask({ ...currentTask, priority: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-transparent text-sm font-semibold focus:border-indigo-500 focus:outline-none cursor-pointer dark:text-white"
                  >
                    <option value="low" className="dark:bg-dark-card">Low</option>
                    <option value="medium" className="dark:bg-dark-card">Medium</option>
                    <option value="high" className="dark:bg-dark-card">High</option>
                  </select>
                </div>

                {/* Due Date */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">Due Date</label>
                  <input
                    type="date"
                    value={currentTask.dueDate}
                    onChange={(e) => setCurrentTask({ ...currentTask, dueDate: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-transparent text-sm font-medium focus:border-indigo-500 focus:outline-none dark:text-white cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setIsTaskModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-350 bg-transparent hover:bg-slate-50 dark:hover:bg-slate-850 transition-all focus:outline-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2.5 text-xs font-bold rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white shadow-md shadow-indigo-100 dark:shadow-none transition-all focus:outline-none"
                >
                  {taskModalMode === 'create' ? 'Create Task' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. CONFIRMATION MODAL */}
      <Modal
        isOpen={isConfirmOpen}
        title={confirmConfig.title}
        message={confirmConfig.message}
        onConfirm={handleConfirmedDelete}
        onCancel={() => setIsConfirmOpen(false)}
        isDangerous={true}
      />
    </div>
  );
}
