import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ShieldAlert, Trash2, UserPlus } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../context/ToastContext';
import { MemberStatusBadge, RoleBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatDate, getInitials } from '../utils/format';
import type { User, UserRole } from '../types';

export function TeamPage() {
  const { user: currentUser, isAdmin } = useAuth();
  const { t, lang } = useI18n();
  const { showToast } = useToast();

  const [members, setMembers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteJobTitle, setInviteJobTitle] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('viewer');
  const [inviteError, setInviteError] = useState('');
  const [inviting, setInviting] = useState(false);

  const [removingMember, setRemovingMember] = useState<User | null>(null);
  const [removing, setRemoving] = useState(false);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.team.list();
      setMembers(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load team', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchMembers();
  }, [fetchMembers]);

  const handleInviteSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setInviteError('');

    if (inviteName.trim().length < 2) {
      setInviteError(t('auth.errNameMin'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim())) {
      setInviteError(t('auth.errEmailRequired'));
      return;
    }

    setInviting(true);
    try {
      const res = await api.team.invite({
        name: inviteName.trim(),
        email: inviteEmail.trim(),
        role: inviteRole,
        jobTitle: inviteJobTitle.trim() || undefined,
      });
      setMembers((prev) => [...prev, res.data]);
      showToast(t('team.invitedToast', { email: res.data.email }), 'success');
      setInviteOpen(false);
      setInviteName('');
      setInviteEmail('');
      setInviteJobTitle('');
      setInviteRole('viewer');
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Failed to invite member');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (member: User, role: UserRole) => {
    if (!isAdmin || member.role === role) return;
    try {
      const res = await api.team.update(member.id, { role });
      setMembers((prev) => prev.map((m) => (m.id === member.id ? res.data : m)));
      showToast(t('team.roleUpdated', { name: member.name }), 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update role', 'error');
    }
  };

  const handleRemoveConfirm = async () => {
    if (!removingMember) return;
    setRemoving(true);
    try {
      await api.team.remove(removingMember.id);
      setMembers((prev) => prev.filter((m) => m.id !== removingMember.id));
      showToast(t('team.removedToast', { name: removingMember.name }), 'success');
      setRemovingMember(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove member', 'error');
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t('team.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('team.subtitle')}</p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setInviteError('');
              setInviteOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-2xs transition hover:bg-indigo-700"
          >
            <UserPlus className="h-4 w-4" />
            {t('team.invite')}
          </button>
        )}
      </div>

      {!isAdmin && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{t('team.adminOnlyHint')}</span>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">{t('team.col.member')}</th>
                <th className="px-5 py-3">{t('team.col.jobTitle')}</th>
                <th className="px-5 py-3">{t('team.col.role')}</th>
                <th className="px-5 py-3">{t('team.col.status')}</th>
                <th className="px-5 py-3">{t('team.col.joined')}</th>
                {isAdmin && <th className="px-5 py-3 text-right">{t('team.col.actions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="px-5 py-10 text-center text-slate-500">
                    {t('common.loading')}
                  </td>
                </tr>
              ) : (
                members.map((member) => {
                  const isSelf = member.id === currentUser?.id;
                  return (
                    <tr key={member.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                            style={{ backgroundColor: member.avatarColor }}
                          >
                            {getInitials(member.name)}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 font-medium text-slate-900">
                              <span>{member.name}</span>
                              {isSelf && (
                                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-600">
                                  {t('team.you')}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500">{member.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                        {member.jobTitle}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        {isAdmin ? (
                          <select
                            aria-label={`${t('team.col.role')} ${member.name}`}
                            value={member.role}
                            onChange={(e) =>
                              void handleRoleChange(member, e.target.value as UserRole)
                            }
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                          >
                            <option value="admin">{t('role.admin')}</option>
                            <option value="manager">{t('role.manager')}</option>
                            <option value="viewer">{t('role.viewer')}</option>
                          </select>
                        ) : (
                          <RoleBadge role={member.role} />
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <MemberStatusBadge status={member.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                        {formatDate(member.createdAt, lang)}
                      </td>
                      {isAdmin && (
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setRemovingMember(member)}
                            aria-label={`${t('common.delete')} ${member.name}`}
                            className="rounded-md p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invite Modal */}
      <Modal
        open={inviteOpen}
        onClose={inviting ? () => {} : () => setInviteOpen(false)}
        title={t('team.inviteTitle')}
        subtitle={t('team.inviteSubtitle')}
        footer={
          <>
            <button
              type="button"
              disabled={inviting}
              onClick={() => setInviteOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              form="invite-form"
              disabled={inviting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {inviting ? t('common.saving') : t('team.invite')}
            </button>
          </>
        }
      >
        <form id="invite-form" onSubmit={handleInviteSubmit} className="space-y-4">
          {inviteError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {inviteError}
            </div>
          )}

          <div>
            <label htmlFor="invite-name" className="mb-1 block text-sm font-medium text-slate-700">
              {t('auth.fullName')} *
            </label>
            <input
              id="invite-name"
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Jordan Lee"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="invite-email" className="mb-1 block text-sm font-medium text-slate-700">
              {t('auth.email')} *
            </label>
            <input
              id="invite-email"
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="jordan@pulseops.io"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="invite-job" className="mb-1 block text-sm font-medium text-slate-700">
                {t('auth.jobTitle')}
              </label>
              <input
                id="invite-job"
                type="text"
                value={inviteJobTitle}
                onChange={(e) => setInviteJobTitle(e.target.value)}
                placeholder="Operations Specialist"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="invite-role" className="mb-1 block text-sm font-medium text-slate-700">
                {t('team.col.role')}
              </label>
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as UserRole)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="admin">{t('role.admin')}</option>
                <option value="manager">{t('role.manager')}</option>
                <option value="viewer">{t('role.viewer')}</option>
              </select>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(removingMember)}
        onClose={() => setRemovingMember(null)}
        onConfirm={handleRemoveConfirm}
        loading={removing}
        title={t('team.removeTitle')}
        message={
          removingMember
            ? t('team.removeMessage', {
                name: removingMember.name,
                email: removingMember.email,
              })
            : ''
        }
        confirmLabel={t('common.delete')}
      />
    </div>
  );
}
