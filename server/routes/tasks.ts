import { Router } from 'express';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../auth.ts';
import { nextTaskId, readDb, writeDb } from '../store.ts';
import type { Priority, Task, TaskComment, TaskStatus } from '../types.ts';

const router = Router();

const VALID_STATUSES: TaskStatus[] = ['backlog', 'in_progress', 'in_review', 'done'];
const VALID_PRIORITIES: Priority[] = ['low', 'medium', 'high'];

router.get('/', (req, res) => {
  const assigneeId = String(req.query.assigneeId ?? '').trim();
  const priority = String(req.query.priority ?? '').trim();
  const search = String(req.query.search ?? '').trim().toLowerCase();

  const db = readDb();
  let items = [...db.tasks];

  if (assigneeId && assigneeId !== 'all') {
    items = items.filter((t) => t.assigneeId === assigneeId);
  }
  if (priority && priority !== 'all') {
    items = items.filter((t) => t.priority === priority);
  }
  if (search) {
    items = items.filter(
      (t) =>
        t.id.toLowerCase().includes(search) ||
        t.title.toLowerCase().includes(search) ||
        t.description.toLowerCase().includes(search) ||
        (t.orderId ?? '').toLowerCase().includes(search),
    );
  }

  res.json({ data: items });
});

router.post('/', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const title = String(req.body?.title ?? '').trim();
  const description = String(req.body?.description ?? '').trim();
  const status = String(req.body?.status ?? 'backlog') as TaskStatus;
  const priority = String(req.body?.priority ?? 'medium') as Priority;
  const assigneeId = String(req.body?.assigneeId ?? '').trim();
  const orderId = String(req.body?.orderId ?? '').trim() || undefined;
  const dueDate = String(req.body?.dueDate ?? '').trim();

  if (!title) {
    res.status(400).json({ error: 'Task title is required' });
    return;
  }
  if (!VALID_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Invalid task status' });
    return;
  }
  if (!VALID_PRIORITIES.includes(priority)) {
    res.status(400).json({ error: 'Invalid task priority' });
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    res.status(400).json({ error: 'Valid due date (YYYY-MM-DD) is required' });
    return;
  }

  const db = readDb();
  const resolvedAssignee = db.users.some((u) => u.id === assigneeId)
    ? assigneeId
    : db.users[0]?.id ?? 'usr-1';

  const task: Task = {
    id: nextTaskId(db),
    title,
    description,
    status,
    priority,
    assigneeId: resolvedAssignee,
    orderId,
    dueDate,
    comments: [],
    createdAt: new Date().toISOString(),
  };

  db.tasks.unshift(task);
  writeDb(db);
  res.status(201).json({ data: task });
});

router.patch('/:id', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const db = readDb();
  const index = db.tasks.findIndex((t) => t.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }

  const updated: Task = { ...db.tasks[index] };

  if (req.body?.title !== undefined) {
    const title = String(req.body.title).trim();
    if (!title) {
      res.status(400).json({ error: 'Task title cannot be empty' });
      return;
    }
    updated.title = title;
  }

  if (req.body?.description !== undefined) {
    updated.description = String(req.body.description).trim();
  }

  if (req.body?.status !== undefined) {
    const status = String(req.body.status) as TaskStatus;
    if (!VALID_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid task status' });
      return;
    }
    updated.status = status;
  }

  if (req.body?.priority !== undefined) {
    const priority = String(req.body.priority) as Priority;
    if (!VALID_PRIORITIES.includes(priority)) {
      res.status(400).json({ error: 'Invalid task priority' });
      return;
    }
    updated.priority = priority;
  }

  if (req.body?.assigneeId !== undefined) {
    const assigneeId = String(req.body.assigneeId).trim();
    if (db.users.some((u) => u.id === assigneeId)) {
      updated.assigneeId = assigneeId;
    }
  }

  if (req.body?.orderId !== undefined) {
    const orderId = String(req.body.orderId).trim();
    updated.orderId = orderId || undefined;
  }

  if (req.body?.dueDate !== undefined) {
    const dueDate = String(req.body.dueDate).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      res.status(400).json({ error: 'Valid due date (YYYY-MM-DD) is required' });
      return;
    }
    updated.dueDate = dueDate;
  }

  db.tasks[index] = updated;
  writeDb(db);
  res.json({ data: updated });
});

router.delete('/:id', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const db = readDb();
  const index = db.tasks.findIndex((t) => t.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }

  const [removed] = db.tasks.splice(index, 1);
  writeDb(db);
  res.json({ deleted: true, id: removed.id });
});

router.post('/:id/comments', requireAuth, (req: AuthenticatedRequest, res) => {
  const text = String(req.body?.text ?? '').trim();
  if (!text) {
    res.status(400).json({ error: 'Comment text is required' });
    return;
  }

  const db = readDb();
  const task = db.tasks.find((t) => t.id === req.params.id);
  if (!task) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }

  const comment: TaskComment = {
    id: `cmt-${Date.now()}`,
    authorId: req.user!.id,
    authorName: req.user!.name,
    text,
    createdAt: new Date().toISOString(),
  };

  task.comments.push(comment);
  writeDb(db);
  res.status(201).json({ data: task, comment });
});

export default router;
