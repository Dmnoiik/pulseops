import { useCallback, useEffect, useState, type DragEvent } from 'react';
import { Calendar, MessageSquare, Plus, Search, X } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../context/ToastContext';
import { PriorityBadge } from '../components/StatusBadge';
import { TaskModal } from '../components/TaskModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatDate, getInitials } from '../utils/format';
import type { Order, Task, TaskStatus, User } from '../types';

const COLUMNS: Array<{ status: TaskStatus; accent: string }> = [
  { status: 'backlog', accent: 'bg-slate-400' },
  { status: 'in_progress', accent: 'bg-sky-500' },
  { status: 'in_review', accent: 'bg-amber-500' },
  { status: 'done', accent: 'bg-emerald-500' },
];

export function TasksPage() {
  const { canEdit } = useAuth();
  const { t, lang } = useI18n();
  const { showToast } = useToast();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [teamMembers, setTeamMembers] = useState<User[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.tasks.list({
        assigneeId: assigneeFilter !== 'all' ? assigneeFilter : undefined,
        priority: priorityFilter !== 'all' ? priorityFilter : undefined,
        search: debouncedSearch || undefined,
      });
      setTasks(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load tasks', 'error');
    } finally {
      setLoading(false);
    }
  }, [assigneeFilter, priorityFilter, debouncedSearch, showToast]);

  useEffect(() => {
    void fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    void api.team
      .list()
      .then((res) => setTeamMembers(res.data))
      .catch(() => {});
    void api.orders
      .list({ limit: 100 })
      .then((res) => setOrders(res.data))
      .catch(() => {});
  }, []);

  const moveTaskStatus = async (task: Task, nextStatus: TaskStatus) => {
    if (!canEdit || task.status === nextStatus) return;
    setTasks((prev) =>
      prev.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item)),
    );
    try {
      await api.tasks.update(task.id, { stage: nextStatus });
      showToast(
        t('tasks.moved', { id: task.id, status: t(`taskStatus.${nextStatus}`) }),
        'success',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to move task', 'error');
    }
  };

  const handleDragStart = (event: DragEvent<HTMLDivElement>, taskId: string) => {
    if (!canEdit) return;
    event.dataTransfer.setData('text/plain', taskId);
    event.dataTransfer.effectAllowed = 'move';
    setDraggingId(taskId);
  };

  const handleDrop = (event: DragEvent<HTMLElement>, targetStatus: TaskStatus) => {
    event.preventDefault();
    setDragOverColumn(null);
    const taskId = event.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    if (!taskId) return;
    const task = tasks.find((item) => item.id === taskId);
    if (task) {
      void moveTaskStatus(task, targetStatus);
    }
  };

  const handleTaskSaved = (saved: Task) => {
    setTasks((prev) => {
      const exists = prev.some((item) => item.id === saved.id);
      if (exists) {
        return prev.map((item) => (item.id === saved.id ? saved : item));
      }
      return [saved, ...prev];
    });
    if (selectedTask?.id === saved.id) {
      setSelectedTask(saved);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTask) return;
    setDeleteLoading(true);
    try {
      await api.tasks.delete(deletingTask.id);
      showToast(t('tasks.deleted', { id: deletingTask.id }), 'success');
      setTasks((prev) => prev.filter((item) => item.id !== deletingTask.id));
      setDeletingTask(null);
      setModalOpen(false);
      setSelectedTask(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete task', 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const getMember = (id: string) => teamMembers.find((m) => m.id === id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t('tasks.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('tasks.subtitle')}</p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setSelectedTask(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-2xs transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            {t('tasks.newTask')}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            aria-label={t('tasks.searchPlaceholder')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('tasks.searchPlaceholder')}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-8 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setDebouncedSearch('');
              }}
              aria-label={t('common.clear')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="md:col-span-3">
          <select
            aria-label={t('tasks.field.assignee')}
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">{t('tasks.allAssignees')}</option>
            {teamMembers.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            aria-label={t('tasks.field.priority')}
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">{t('orders.allPriorities')}</option>
            <option value="high">{t('priority.high')}</option>
            <option value="medium">{t('priority.medium')}</option>
            <option value="low">{t('priority.low')}</option>
          </select>
        </div>
      </div>

      {/* Kanban Columns */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          {t('common.loading')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map(({ status, accent }) => {
            const colTasks = tasks.filter((item) => item.status === status);
            const isDragTarget = dragOverColumn === status;

            return (
              <section
                key={status}
                aria-label={t(`taskStatus.${status}`)}
                onDragOver={(e) => {
                  if (!canEdit) return;
                  e.preventDefault();
                  setDragOverColumn(status);
                }}
                onDragLeave={() => {
                  if (dragOverColumn === status) setDragOverColumn(null);
                }}
                onDrop={(e) => handleDrop(e, status)}
                className={`flex min-h-[420px] flex-col rounded-xl border transition ${
                  isDragTarget
                    ? 'border-indigo-400 bg-indigo-50/50 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 bg-slate-100/70'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-200/80 px-3.5 py-3">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${accent}`} />
                    <h2 className="text-sm font-semibold text-slate-800">
                      {t(`taskStatus.${status}`)}
                    </h2>
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 shadow-2xs">
                    {colTasks.length}
                  </span>
                </div>

                <div className="flex-1 space-y-3 p-3">
                  {colTasks.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 px-3 py-8 text-center text-xs text-slate-400">
                      {isDragTarget ? t('tasks.dropHere') : t('tasks.emptyColumn')}
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const assignee = getMember(task.assigneeId);
                      return (
                        <div
                          key={task.id}
                          draggable={canEdit}
                          onDragStart={(e) => handleDragStart(e, task.id)}
                          onDragEnd={() => {
                            setDraggingId(null);
                            setDragOverColumn(null);
                          }}
                          className={`group rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs transition hover:border-indigo-300 hover:shadow-sm ${
                            draggingId === task.id ? 'opacity-50' : ''
                          } ${canEdit ? 'cursor-grab active:cursor-grabbing' : ''}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-indigo-600">
                              {task.id}
                            </span>
                            <PriorityBadge priority={task.priority} />
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTask(task);
                              setModalOpen(true);
                            }}
                            className="mt-1.5 block w-full text-left text-sm font-semibold text-slate-900 transition hover:text-indigo-600"
                          >
                            {task.title}
                          </button>

                          {task.orderId && (
                            <div className="mt-1.5">
                              <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                                {task.orderId}
                              </span>
                            </div>
                          )}

                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                            <div className="flex items-center gap-2">
                              {assignee && (
                                <span
                                  title={assignee.name}
                                  className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                  style={{ backgroundColor: assignee.avatarColor }}
                                >
                                  {getInitials(assignee.name)}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                {formatDate(task.dueDate, lang)}
                              </span>
                            </div>

                            <span className="inline-flex items-center gap-1 text-slate-400">
                              <MessageSquare className="h-3.5 w-3.5" />
                              {task.comments.length}
                            </span>
                          </div>

                          {canEdit && (
                            <div className="mt-2.5 pt-2 border-t border-slate-100">
                              <select
                                aria-label={`${t('tasks.field.status')} ${task.id}`}
                                value={task.status}
                                onChange={(e) =>
                                  void moveTaskStatus(task, e.target.value as TaskStatus)
                                }
                                className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
                              >
                                <option value="backlog">{t('taskStatus.backlog')}</option>
                                <option value="in_progress">{t('taskStatus.in_progress')}</option>
                                <option value="in_review">{t('taskStatus.in_review')}</option>
                                <option value="done">{t('taskStatus.done')}</option>
                              </select>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <TaskModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        task={selectedTask}
        teamMembers={teamMembers}
        orders={orders}
        onSaved={handleTaskSaved}
        onDeleteRequest={(task) => setDeletingTask(task)}
      />

      <ConfirmDialog
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleteLoading}
        title={t('tasks.deleteTitle')}
        message={
          deletingTask
            ? t('tasks.deleteMessage', { id: deletingTask.id, title: deletingTask.title })
            : ''
        }
        confirmLabel={t('common.delete')}
      />
    </div>
  );
}
