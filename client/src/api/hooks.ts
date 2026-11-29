import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { ListResult } from '@shared/types';

export interface ListParams {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: string;
  sort?: string;
  dir?: 'asc' | 'desc';
  includeArchived?: boolean;
}

function toQuery(params: ListParams): string {
  const sp = new URLSearchParams();
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));
  if (params.q) sp.set('q', params.q);
  if (params.status) sp.set('status', params.status);
  if (params.sort) sp.set('sort', params.sort);
  if (params.dir) sp.set('dir', params.dir);
  if (params.includeArchived) sp.set('includeArchived', '1');
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export function useList<T = Record<string, unknown>>(module: string, params: ListParams, enabled = true) {
  return useQuery({
    queryKey: ['list', module, params],
    queryFn: () => api.get<ListResult<T>>(`/${module}${toQuery(params)}`),
    enabled,
  });
}

export function useDetail<T = Record<string, unknown>>(module: string, id: number | string | undefined) {
  return useQuery({
    queryKey: ['detail', module, id],
    queryFn: () => api.get<T>(`/${module}/${id}`),
    enabled: id != null,
  });
}

export function useLookups() {
  return useQuery({
    queryKey: ['lookups'],
    queryFn: () => api.get<LookupData>('/lookups'),
    staleTime: 5 * 60_000,
  });
}

export interface LookupData {
  departments: { id: number; code: string; name_fr: string; name_ar: string }[];
  employees: { id: number; reference: string; name: string; job_title: string; department_id: number }[];
  productCategories: { id: number; name_fr: string; name_ar: string }[];
  cashRegisters: { id: number; reference: string; label: string }[];
  bankAccounts: { id: number; reference: string; label: string }[];
  templates: { id: string; labelFr: string; labelAr: string; descriptionFr: string }[];
  wilayas: { code: string; name_fr: string; name_ar: string }[];
}

export function useSaveResource(module: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['list', module] });
    void qc.invalidateQueries({ queryKey: ['detail', module] });
  };
  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post(`/${module}`, body),
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Record<string, unknown> }) => api.patch(`/${module}/${id}`, body),
    onSuccess: invalidate,
  });
  const archive = useMutation({
    mutationFn: (id: number) => api.post(`/${module}/${id}/archive`),
    onSuccess: invalidate,
  });
  const restore = useMutation({
    mutationFn: (id: number) => api.post(`/${module}/${id}/restore`),
    onSuccess: invalidate,
  });
  return { create, update, archive, restore };
}
