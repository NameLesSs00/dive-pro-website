'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FiCheckCircle, FiEdit2, FiPlus, FiSearch, FiTrash2, FiX } from 'react-icons/fi';
import ApiErrorMessage from '@/components/api/ApiErrorMessage';
import { ApiResponse } from '@/lib/models/apiResponse';
import { selectAccessToken } from '@/features/auth/authSelectors';
import { useAppSelector } from '@/store/hooks';

type Resource = { id: number; value: string };
type ListParams = { pageNumber: number; pageSize: number; search: string };

type Props = {
  title: string;
  description: string;
  queryKey: string[];
  list: (token: string | null, params: ListParams) => Promise<ApiResponse<Resource[]>>;
  create: (payload: { value: string }, token: string) => Promise<ApiResponse<Resource>>;
  update: (id: number, payload: { value: string }, token: string) => Promise<ApiResponse<Resource>>;
  remove: (id: number, token: string) => Promise<ApiResponse<null>>;
};

export default function AdminValueResourcePage({
  title,
  description,
  queryKey,
  list,
  create,
  update,
  remove,
}: Props) {
  const token = useAppSelector(selectAccessToken);
  const queryClient = useQueryClient();
  const [pageNumber, setPageNumber] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ value: '' });
  const [selected, setSelected] = useState<Resource | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const pageSize = 10;

  const listQuery = useQuery({
    queryKey: [...queryKey, { pageNumber, pageSize, search }],
    queryFn: async () => {
      if (!token) throw new Error('You need to login again.');
      const response = await list(token, { pageNumber, pageSize, search });
      return { items: response.data, pagination: response.pagination };
    },
    enabled: Boolean(token),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey });
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!token) throw new Error('You need to login again.');
      return create(form, token);
    },
    onSuccess: () => {
      refresh();
      setStatusMessage(`${title.slice(0, -1)} created successfully.`);
      resetModal();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!token || !selected) throw new Error('You need to login again.');
      return update(selected.id, form, token);
    },
    onSuccess: () => {
      refresh();
      setStatusMessage(`${title.slice(0, -1)} updated successfully.`);
      resetModal();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      if (!token) throw new Error('You need to login again.');
      await remove(id, token);
    },
    onSuccess: () => {
      refresh();
      setConfirmDeleteId(null);
      setStatusMessage(`${title.slice(0, -1)} deleted successfully.`);
    },
  });

  const resetModal = () => {
    setIsModalOpen(false);
    setSelected(null);
    setForm({ value: '' });
  };

  const closeModal = () => {
    if (createMutation.isPending || updateMutation.isPending) return;
    resetModal();
  };

  const openCreate = () => {
    setSelected(null);
    setForm({ value: '' });
    createMutation.reset();
    updateMutation.reset();
    setStatusMessage('');
    setIsModalOpen(true);
  };

  const openEdit = (resource: Resource) => {
    setSelected(resource);
    setForm({ value: resource.value });
    createMutation.reset();
    updateMutation.reset();
    setStatusMessage('');
    setIsModalOpen(true);
  };

  const items = listQuery.data?.items ?? [];
  const pagination = listQuery.data?.pagination;
  const totalCount = Number(pagination?.totalCount ?? items.length);
  const isSaving = createMutation.isPending || updateMutation.isPending;
  const modalError = selected ? updateMutation.error : createMutation.error;
  const showModalError = selected ? updateMutation.isError : createMutation.isError;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-[#D9E4F5] bg-white p-6 shadow-[0_18px_50px_rgba(0,17,58,0.08)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold uppercase text-[#0037AD]">Store setup</p>
            <h1 className="mt-2 text-3xl font-bold text-[#00113A]">{title}</h1>
            <p className="mt-3 max-w-2xl text-[#5E6675]">{description}</p>
          </div>
          <button type="button" onClick={openCreate} className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#0037AD] px-5 font-bold text-white">
            <FiPlus className="h-4 w-4" /> Create {title.slice(0, -1).toLowerCase()}
          </button>
        </div>
      </div>

      <section className="rounded-lg border border-[#D9E4F5] bg-white p-4 md:p-6">
        {statusMessage && (
          <div className="mb-5 flex gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <FiCheckCircle className="h-5 w-5" /> {statusMessage}
          </div>
        )}
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <form
            className="flex max-w-md gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setPageNumber(1);
              setSearch(searchInput.trim());
            }}
          >
            <label className="relative flex-1">
              <FiSearch className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0037AD]" />
              <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} className="h-11 w-full rounded-lg border border-[#D9E4F5] bg-[#F7FAFF] pl-11 pr-4" placeholder={`Search ${title.toLowerCase()}`} />
            </label>
            <button type="submit" className="h-11 rounded-lg border border-[#D9E4F5] px-5 font-bold text-[#0037AD]">Search</button>
          </form>
          <p className="text-sm font-semibold text-[#5E6675]">{totalCount} {title.toLowerCase()}</p>
        </div>

        {listQuery.isError && <ApiErrorMessage error={listQuery.error} title={`Could not load ${title.toLowerCase()}`} />}
        {listQuery.isLoading ? (
          <div className="h-40 animate-pulse rounded-lg bg-[#F7FAFF]" />
        ) : items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead><tr className="border-b border-[#E5ECF8] text-sm text-[#5E6675]"><th className="px-4 py-3">Value</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-[#E5ECF8]">
                    <td className="px-4 py-4 font-bold text-[#00113A]">{item.value}</td>
                    <td className="px-4 py-4">
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => openEdit(item)} className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF1FF] text-[#0037AD]" aria-label={`Edit ${item.value}`}><FiEdit2 /></button>
                        <button type="button" onClick={() => setConfirmDeleteId(item.id)} className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600" aria-label={`Delete ${item.value}`}><FiTrash2 /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-lg bg-[#F7FAFF] px-4 py-12 text-center text-[#5E6675]">No {title.toLowerCase()} found.</div>
        )}
      </section>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#00113A]/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E5ECF8] px-5 py-4">
              <h2 className="text-xl font-bold text-[#00113A]">{selected ? `Edit ${title.slice(0, -1).toLowerCase()}` : `Create ${title.slice(0, -1).toLowerCase()}`}</h2>
              <button type="button" onClick={closeModal} className="flex h-9 w-9 items-center justify-center" aria-label="Close"><FiX /></button>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (selected) updateMutation.mutate();
                else createMutation.mutate();
              }}
              className="space-y-4 p-5"
            >
              {showModalError && <ApiErrorMessage error={modalError} title={`Could not save ${title.toLowerCase()}`} />}
              <label className="block">
                <span className="mb-2 block text-sm font-bold text-[#00113A]">Value</span>
                <input value={form.value} onChange={(event) => setForm({ value: event.target.value })} required className="h-12 w-full rounded-lg border border-[#D9E4F5] px-4" placeholder="3mm or Full Foot" />
              </label>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={closeModal} disabled={isSaving} className="h-11 rounded-lg border border-[#D9E4F5] px-5 font-bold">Cancel</button>
                <button type="submit" disabled={isSaving} className="h-11 rounded-lg bg-[#0037AD] px-5 font-bold text-white">{isSaving ? 'Saving...' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDeleteId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#00113A]/40 p-4">
          <div className="w-full max-w-sm rounded-lg bg-white p-6">
            <h2 className="text-xl font-bold text-[#00113A]">Delete {title.slice(0, -1).toLowerCase()}?</h2>
            <p className="mt-2 text-sm text-[#5E6675]">This action cannot be undone.</p>
            {deleteMutation.isError && <div className="mt-4"><ApiErrorMessage error={deleteMutation.error} title="Could not delete" /></div>}
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setConfirmDeleteId(null)} className="h-11 rounded-lg border px-5 font-bold">Cancel</button>
              <button type="button" onClick={() => deleteMutation.mutate(confirmDeleteId)} disabled={deleteMutation.isPending} className="h-11 rounded-lg bg-red-600 px-5 font-bold text-white">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
