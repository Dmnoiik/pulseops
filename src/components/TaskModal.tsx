import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Lock, MessageSquare, Send, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { api, type TaskInput } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../context/ToastContext';
import { addDaysIsoDate, formatDateTime, todayIsoDate } from '../utils/format';
import type { Order, Priority, Task, TaskStatus, User } from '../types';

interface TaskModalProps {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  teamMembers: User[];
  orders: Order[];
  onSaved: (task: Task) => void;
  onDeleteRequest?: (task: Task) => void;
}

export function TaskModal({
  open,
  onClose,
  task,
  teamMembers,
  orders,
  onSaved,
  onDeleteRequest,
}: TaskModalProps) {
  const { isAuthenticated, canEdit } = useAuth();
  const { t, lang } = useI18n();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('backlog');
  const [priority, setPriority] = useState<Priority>('medium');
  const [assigneeId, setAssigneeId] = useState('');
  const [orderId, setOrderId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [comments, setComments] = useState(task?.comments ?? []);

  useEffect(() => {
    if (!open) return;
    setError('');
    setCommentText('');
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setStatus(task.status);
      setPriority(task.priority);
      setAssigneeId(task.assigneeId);
      setOrderId(task.orderId ?? '');
      setDueDate(task.dueDate);
      setComments(task.comments);
    } else {
      setTitle('');
      setDescription('');
      setStatus('backlog');
      setPriority('medium');
      setAssigneeId(teamMembers[0]?.id ?? 'usr-1');
      setOrderId('');
      setDueDate(addDaysIsoDate(todayIsoDate(), 7));
      setComments([]);
    }
  }, [open, task, teamMembers]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canEdit) return;
    setError('');

    if (!title.trim()) {
      setError(t('tasks.errTitle'));
      return;
    }
    if (!dueDate) {
      setError(t('tasks.errDueDate'));
      return;
    }

    const payload: TaskInput = {
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      assigneeId: assigneeId || teamMembers[0]?.id || 'usr-1',
      orderId: orderId || undefined,
      dueDate,
    };

    setSubmitting(true);
    try {
      if (task) {
        const res = await api.tasks.update(task.id, payload);
        showToast(t('tasks.updated', { id: res.data.id }), 'success');
        onSaved(res.data);
      } else {
        const res = await api.tasks.create(payload);
        showToast(t('tasks.created', { id: res.data.id }), 'success');
        onSaved(res.data);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save task');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddComment = async (event: FormEvent) => {
    event.preventDefault();
    if (!task || !commentText.trim()) return;

    setPostingComment(true);
    try {
      const res = await api.tasks.addComment(task.id, commentText.trim());
      setComments(res.data.comments);
      setCommentText('');
      showToast(t('tasks.commentAdded'), 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to post comment', 'error');
    } finally {
      setPostingComment(false);
    }
  };

  const fieldsDisabled = Boolean(task && !canEdit);

  return (
    <Modal
      open={open}
      onClose={submitting ? () => {} : onClose}
      title={task ? `${t('tasks.editTask')} — ${task.id}` : t('tasks.newTask')}
      size="lg"
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <div>
            {task && canEdit && onDeleteRequest && (
              <button
                type="button"
                onClick={() => onDeleteRequest(task)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-4 w-4" />
                {t('common.delete')}
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {canEdit ? t('common.cancel') : t('common.close')}
            </button>
            {canEdit && (
              <button
                type="submit"
                form="task-form"
                disabled={submitting}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-2xs hover:bg-indigo-700 disabled:opacity-50"
              >
                {submitting ? t('common.saving') : task ? t('common.save') : t('common.create')}
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        <form id="task-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          {fieldsDisabled && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-600">
              {t('common.viewOnly')}
            </div>
          )}

          <div>
            <label htmlFor="task-title" className="mb-1 block text-sm font-medium text-slate-700">
              {t('tasks.field.title')} *
            </label>
            <input
              id="task-title"
              type="text"
              disabled={fieldsDisabled}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label htmlFor="task-desc" className="mb-1 block text-sm font-medium text-slate-700">
              {t('tasks.field.description')}
            </label>
            <textarea
              id="task-desc"
              rows={3}
              disabled={fieldsDisabled}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-status" className="mb-1 block text-sm font-medium text-slate-700">
                {t('tasks.field.status')}
              </label>
              <select
                id="task-status"
                disabled={fieldsDisabled}
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
              >
                <option value="backlog">{t('taskStatus.backlog')}</option>
                <option value="in_progress">{t('taskStatus.in_progress')}</option>
                <option value="in_review">{t('taskStatus.in_review')}</option>
                <option value="done">{t('taskStatus.done')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="task-priority" className="mb-1 block text-sm font-medium text-slate-700">
                {t('tasks.field.priority')}
              </label>
              <select
                id="task-priority"
                disabled={fieldsDisabled}
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
              >
                <option value="low">{t('priority.low')}</option>
                <option value="medium">{t('priority.medium')}</option>
                <option value="high">{t('priority.high')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="task-assignee" className="mb-1 block text-sm font-medium text-slate-700">
                {t('tasks.field.assignee')}
              </label>
              <select
                id="task-assignee"
                disabled={fieldsDisabled}
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
              >
                {teamMembers.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-order" className="mb-1 block text-sm font-medium text-slate-700">
                {t('tasks.field.order')}
              </label>
              <select
                id="task-order"
                disabled={fieldsDisabled}
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
              >
                <option value="">{t('common.none')}</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.id} — {o.customer}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-due-date" className="mb-1 block text-sm font-medium text-slate-700">
                {t('tasks.field.dueDate')} *
              </label>
              <input
                id="task-due-date"
                type="date"
                disabled={fieldsDisabled}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
              />
            </div>
          </div>
        </form>

        {/* Comments section for existing tasks (all roles including Viewer can comment) */}
        {task && (
          <div className="border-t border-slate-200 pt-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <MessageSquare className="h-4 w-4 text-slate-500" />
              <span>
                {t('tasks.comments')} ({comments.length})
              </span>
            </div>

            <div className="mb-4 max-h-48 space-y-2.5 overflow-y-auto">
              {comments.length === 0 ? (
                <p className="text-sm text-slate-500">{t('tasks.noComments')}</p>
              ) : (
                comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800">{comment.authorName}</span>
                      <span className="text-slate-400">
                        {formatDateTime(comment.createdAt, lang)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{comment.text}</p>
                  </div>
                ))
              )}
            </div>

            {isAuthenticated ? (
              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  type="text"
                  aria-label={t('tasks.commentPlaceholder')}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={t('tasks.commentPlaceholder')}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="submit"
                  disabled={postingComment || !commentText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" />
                  {t('tasks.addComment')}
                </button>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <span className="inline-flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                  {t('guest.signInToComment')}
                </span>
                <Link
                  to="/login"
                  onClick={onClose}
                  className="shrink-0 font-semibold text-indigo-600 hover:text-indigo-500"
                >
                  {t('auth.signIn')}
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
