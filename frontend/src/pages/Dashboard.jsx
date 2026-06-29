import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  FolderKanban,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api, getApiError } from '../lib/api';
import { useAuth } from '../lib/useAuth';
import { usePageTitle } from '../lib/usePageTitle';
import { cn } from '../lib/utils';

const projectStatuses = ['To Do', 'In Progress', 'Done'];

const pageMeta = {
  workspace: {
    title: 'Workspace',
    description: 'Overview of clients, active delivery, and recent project movement.',
  },
  clients: {
    title: 'Clients',
    description: 'Create, edit, and manage client records for your projects.',
  },
  projects: {
    title: 'Projects',
    description: 'Track project ownership, deadlines, and delivery status.',
  },
};

function createEmptyProjectForm(clients) {
  return {
    client_id: clients[0]?.id ? String(clients[0].id) : '',
    title: '',
    status: 'To Do',
    deadline: '',
  };
}

function statusBadge(status) {
  if (status === 'Done') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }

  if (status === 'In Progress') {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }

  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function navItemClass({ isActive }) {
  return cn(
    'flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-colors',
    isActive ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white',
  );
}

export default function Dashboard({ view = 'workspace' }) {
  const page = pageMeta[view] || pageMeta.workspace;
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);
  const [clientForm, setClientForm] = useState({ name: '', email: '', company: '' });
  const [editingClientId, setEditingClientId] = useState(null);
  const [projectForm, setProjectForm] = useState(() => createEmptyProjectForm([]));
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingClient, setIsSavingClient] = useState(false);
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [deletingProjectId, setDeletingProjectId] = useState(null);
  const [deletingClientId, setDeletingClientId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { user, logout } = useAuth();

  usePageTitle(page.title);

  const loadWorkspace = useCallback(async () => {
    setIsLoading(true);
    setError('');

    try {
      const [clientsResponse, projectsResponse] = await Promise.all([
        api.get('/clients'),
        api.get('/projects'),
      ]);

      const nextClients = clientsResponse.data;
      setClients(nextClients);
      setProjects(projectsResponse.data);
      setProjectForm((current) => (
        current.client_id ? current : createEmptyProjectForm(nextClients)
      ));
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return projects;

    return projects.filter((project) => (
      [
        project.title,
        project.client_name,
        project.status,
        project.deadline,
      ].filter(Boolean).some((value) => String(value).toLowerCase().includes(query))
    ));
  }, [projects, search]);

  const stats = useMemo(() => ({
    clients: clients.length,
    projects: projects.length,
    inProgress: projects.filter((project) => project.status === 'In Progress').length,
    done: projects.filter((project) => project.status === 'Done').length,
  }), [clients, projects]);

  const recentProjects = useMemo(() => projects.slice(0, 5), [projects]);
  const recentClients = useMemo(() => clients.slice(0, 5), [clients]);

  const resetClientForm = () => {
    setEditingClientId(null);
    setClientForm({ name: '', email: '', company: '' });
  };

  const resetProjectForm = (nextClients = clients) => {
    setEditingProjectId(null);
    setProjectForm(createEmptyProjectForm(nextClients));
  };

  const showNotice = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2200);
  };

  const handleClientSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSavingClient(true);

    try {
      if (editingClientId) {
        const { data } = await api.put(`/clients/${editingClientId}`, clientForm);
        setClients((current) => current.map((client) => (
          client.id === editingClientId ? data : client
        )));
        setProjects((current) => current.map((project) => (
          project.client_id === editingClientId ? { ...project, client_name: data.name } : project
        )));
        showNotice('Client updated');
      } else {
        const { data } = await api.post('/clients', clientForm);
        const nextClients = [data, ...clients];
        setClients(nextClients);
        setProjectForm((current) => (
          current.client_id ? current : { ...current, client_id: String(data.id) }
        ));
        showNotice('Client saved');
      }

      resetClientForm();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsSavingClient(false);
    }
  };

  const handleEditClient = (client) => {
    setEditingClientId(client.id);
    setClientForm({
      name: client.name,
      email: client.email || '',
      company: client.company || '',
    });
  };

  const handleDeleteClient = async (clientId) => {
    const client = clients.find((item) => item.id === clientId);
    const confirmed = window.confirm(`Delete ${client?.name || 'this client'} and its projects?`);

    if (!confirmed) return;

    setError('');
    setDeletingClientId(clientId);

    try {
      await api.delete(`/clients/${clientId}`);
      const nextClients = clients.filter((item) => item.id !== clientId);
      setClients(nextClients);
      setProjects((current) => current.filter((project) => project.client_id !== clientId));
      setProjectForm((current) => (
        current.client_id === String(clientId) ? createEmptyProjectForm(nextClients) : current
      ));
      if (editingClientId === clientId) resetClientForm();
      showNotice('Client deleted');
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setDeletingClientId(null);
    }
  };

  const handleProjectSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSavingProject(true);

    const payload = {
      client_id: Number(projectForm.client_id),
      title: projectForm.title,
      status: projectForm.status,
      deadline: projectForm.deadline || null,
    };

    try {
      if (editingProjectId) {
        const { data } = await api.put(`/projects/${editingProjectId}`, payload);
        setProjects((current) => current.map((project) => (
          project.id === editingProjectId ? data : project
        )));
        showNotice('Project updated');
      } else {
        const { data } = await api.post('/projects', payload);
        setProjects((current) => [data, ...current]);
        showNotice('Project created');
      }

      resetProjectForm();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleEditProject = (project) => {
    setEditingProjectId(project.id);
    setProjectForm({
      client_id: String(project.client_id),
      title: project.title,
      status: project.status,
      deadline: project.deadline || '',
    });
  };

  const handleDeleteProject = async (projectId) => {
    const confirmed = window.confirm('Delete this project?');

    if (!confirmed) return;

    setError('');
    setDeletingProjectId(projectId);

    try {
      await api.delete(`/projects/${projectId}`);
      setProjects((current) => current.filter((project) => project.id !== projectId));
      if (editingProjectId === projectId) resetProjectForm();
      showNotice('Project deleted');
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setDeletingProjectId(null);
    }
  };

  const handleStatusChange = async (project, status) => {
    setError('');

    try {
      const { data } = await api.put(`/projects/${project.id}`, { status });
      setProjects((current) => current.map((item) => (
        item.id === project.id ? data : item
      )));
      showNotice('Project status updated');
    } catch (err) {
      setError(getApiError(err));
    }
  };

  const renderStats = () => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-500">Total Clients</p>
          <Users size={18} className="text-sky-600" />
        </div>
        <p className="mt-3 text-2xl font-bold text-slate-900">{stats.clients}</p>
      </div>
      <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-500">Total Projects</p>
          <FolderKanban size={18} className="text-indigo-600" />
        </div>
        <p className="mt-3 text-2xl font-bold text-slate-900">{stats.projects}</p>
      </div>
      <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-500">In Progress</p>
          <CalendarDays size={18} className="text-amber-600" />
        </div>
        <p className="mt-3 text-2xl font-bold text-slate-900">{stats.inProgress}</p>
      </div>
      <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-500">Done</p>
          <CheckCircle2 size={18} className="text-emerald-600" />
        </div>
        <p className="mt-3 text-2xl font-bold text-slate-900">{stats.done}</p>
      </div>
    </div>
  );

  const renderWorkspace = () => (
    <div className="space-y-8">
      {renderStats()}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="font-semibold text-slate-900">Recent Projects</h2>
            <Link to="/projects" className="text-sm font-semibold text-sky-600 hover:text-sky-700">
              View all
            </Link>
          </div>
          {recentProjects.length === 0 ? (
            <div className="px-5 py-8 text-sm text-slate-500">No projects yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentProjects.map((project) => (
                <div key={project.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{project.title}</p>
                    <p className="truncate text-xs text-slate-500">{project.client_name}</p>
                  </div>
                  <span className={cn('shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold', statusBadge(project.status))}>
                    {project.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="font-semibold text-slate-900">Clients</h2>
            <Link to="/clients" className="text-sm font-semibold text-sky-600 hover:text-sky-700">
              Manage
            </Link>
          </div>
          {recentClients.length === 0 ? (
            <div className="px-5 py-8 text-sm text-slate-500">No clients yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentClients.map((client) => (
                <div key={client.id} className="px-5 py-4">
                  <p className="truncate text-sm font-semibold text-slate-900">{client.name}</p>
                  <p className="truncate text-xs text-slate-500">{client.company || 'No company'}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderClients = () => (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      <form onSubmit={handleClientSubmit} className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm space-y-4 lg:sticky lg:top-8 lg:self-start">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">{editingClientId ? 'Edit Client' : 'New Client'}</h2>
          <Plus size={18} className="text-sky-600" />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-slate-700">Name</label>
          <input
            type="text"
            required
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/20"
            value={clientForm.name}
            onChange={(e) => setClientForm((current) => ({ ...current, name: e.target.value }))}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-slate-700">Email</label>
          <input
            type="email"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/20"
            value={clientForm.email}
            onChange={(e) => setClientForm((current) => ({ ...current, email: e.target.value }))}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-slate-700">Company</label>
          <input
            type="text"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/20"
            value={clientForm.company}
            onChange={(e) => setClientForm((current) => ({ ...current, company: e.target.value }))}
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isSavingClient}
            className="flex-1 rounded-lg bg-sky-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isSavingClient ? 'Saving...' : editingClientId ? 'Save Changes' : 'Save Client'}
          </button>
          {editingClientId && (
            <button
              type="button"
              onClick={resetClientForm}
              className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="lg:col-span-2 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">Client Directory</h2>
        </div>
        {clients.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            No clients yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-160 text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Client</th>
                  <th className="px-5 py-3 font-semibold">Company</th>
                  <th className="px-5 py-3 font-semibold">Email</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clients.map((client) => (
                  <tr key={client.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 font-semibold text-slate-900">{client.name}</td>
                    <td className="px-5 py-4 text-sm text-slate-600">{client.company || '-'}</td>
                    <td className="px-5 py-4 text-sm text-slate-600">{client.email || '-'}</td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          aria-label={`Edit ${client.name}`}
                          onClick={() => handleEditClient(client)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-sky-50 hover:text-sky-700"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${client.name}`}
                          disabled={deletingClientId === client.id}
                          onClick={() => handleDeleteClient(client.id)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {deletingClientId === client.id ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <Trash2 size={16} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );

  const renderProjects = () => (
    <div className="space-y-6">
      <div className="flex sm:hidden items-center gap-2 text-slate-500 bg-white border border-slate-200 px-3 py-2 rounded-lg w-full">
        <Search size={16} />
        <input
          type="text"
          placeholder="Search projects..."
          className="bg-transparent border-none outline-none text-sm w-full"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <form onSubmit={handleProjectSubmit} className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-slate-900">
            {editingProjectId ? 'Edit Project' : 'New Project'}
          </h2>
          {editingProjectId && (
            <button
              type="button"
              onClick={() => resetProjectForm()}
              className="text-sm font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">Client</label>
            <select
              required
              disabled={clients.length === 0}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:text-slate-400"
              value={projectForm.client_id}
              onChange={(e) => setProjectForm((current) => ({ ...current, client_id: e.target.value }))}
            >
              <option value="">Select client</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>{client.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">Status</label>
            <select
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/20"
              value={projectForm.status}
              onChange={(e) => setProjectForm((current) => ({ ...current, status: e.target.value }))}
            >
              {projectStatuses.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">Title</label>
            <input
              type="text"
              required
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/20"
              value={projectForm.title}
              onChange={(e) => setProjectForm((current) => ({ ...current, title: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">Deadline</label>
            <input
              type="date"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/20"
              value={projectForm.deadline}
              onChange={(e) => setProjectForm((current) => ({ ...current, deadline: e.target.value }))}
            />
          </div>
        </div>

        {clients.length === 0 && (
          <p className="mt-4 text-sm text-slate-500">
            Create a client on the <Link to="/clients" className="font-semibold text-sky-600 hover:text-sky-700">Clients</Link> page before adding projects.
          </p>
        )}

        <button
          type="submit"
          disabled={isSavingProject || clients.length === 0}
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {isSavingProject && <Loader2 size={16} className="animate-spin" />}
          {editingProjectId ? 'Save Changes' : 'Create Project'}
        </button>
      </form>

      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 lg:px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Project Tracker</h2>
          <span className="text-sm text-slate-500">{filteredProjects.length} shown</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-190 text-left">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Project</th>
                <th className="px-5 py-3 font-semibold">Client</th>
                <th className="px-5 py-3 font-semibold">Deadline</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProjects.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                    No projects found.
                  </td>
                </tr>
              ) : (
                filteredProjects.map((project) => (
                  <tr key={project.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{project.title}</p>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600">{project.client_name}</td>
                    <td className="px-5 py-4 text-sm text-slate-600">{project.deadline || '-'}</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <span className={cn('rounded-full border px-2.5 py-1 text-xs font-semibold', statusBadge(project.status))}>
                          {project.status}
                        </span>
                        <select
                          aria-label={`Change status for ${project.title}`}
                          value={project.status}
                          onChange={(e) => handleStatusChange(project, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 outline-none hover:border-slate-300 focus:border-sky-500"
                        >
                          {projectStatuses.map((status) => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          aria-label={`Edit ${project.title}`}
                          onClick={() => handleEditProject(project)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-sky-50 hover:text-sky-700"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${project.title}`}
                          disabled={deletingProjectId === project.id}
                          onClick={() => handleDeleteProject(project.id)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {deletingProjectId === project.id ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <Trash2 size={16} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderPageContent = () => {
    if (view === 'clients') return renderClients();
    if (view === 'projects') return renderProjects();

    return renderWorkspace();
  };

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-800 overflow-hidden">
      {isMobileMenuOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      <aside className={cn(
        'fixed inset-y-0 left-0 z-50 w-64 bg-slate-950 text-slate-300 flex flex-col transition-transform duration-300 ease-in-out',
        'lg:translate-x-0 lg:static lg:flex',
        isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full',
      )}>
        <div className="h-16 flex items-center justify-between px-6 border-b border-slate-800">
          <div className="text-white font-bold text-xl tracking-wide">
            MEIS Desk
          </div>
          <button
            type="button"
            aria-label="Close menu"
            className="lg:hidden text-slate-400 hover:text-white"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 py-6 px-4 space-y-1">
          <NavLink to="/workspace" className={navItemClass}>
            <LayoutDashboard size={18} /> Workspace
          </NavLink>
          <NavLink to="/clients" className={navItemClass}>
            <Users size={18} /> Clients
          </NavLink>
          <NavLink to="/projects" className={navItemClass}>
            <FolderKanban size={18} /> Projects
          </NavLink>
        </nav>

        <div className="border-t border-slate-800 p-4">
          <div className="mb-4">
            <p className="text-sm font-semibold text-white">{user?.name}</p>
            <p className="truncate text-xs text-slate-400">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 hover:text-white"
          >
            <LogOut size={16} /> Logout
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between gap-4 px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <button
              type="button"
              aria-label="Open menu"
              className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <Menu size={20} />
            </button>

            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">MEIS Desk</p>
              <h1 className="truncate text-lg font-bold text-slate-900">{page.title}</h1>
            </div>
          </div>

          {view === 'projects' && (
            <div className="hidden sm:flex items-center gap-2 text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg w-full max-w-md">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search projects..."
                className="bg-transparent border-none outline-none text-sm w-full"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
        </header>

        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-slate-50 p-4 lg:p-8">
          <div className="max-w-7xl mx-auto space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">{page.title}</h2>
              <p className="mt-1 text-sm text-slate-500">{page.description}</p>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {error}
              </div>
            )}

            {notice && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                {notice}
              </div>
            )}

            {isLoading ? (
              <div className="flex min-h-80 items-center justify-center rounded-lg border border-slate-200 bg-white">
                <Loader2 size={24} className="animate-spin text-slate-500" />
              </div>
            ) : (
              renderPageContent()
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
