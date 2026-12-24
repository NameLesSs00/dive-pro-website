'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFin, deleteFin, getFins, updateFin } from '@/lib/apis/finsApi';
import { CreateFinRequest, Fin, FinListParams, UpdateFinRequest } from '@/lib/models/fin';

export const finsQueryKey = ['fins'];

type FinListCache = { fins: Fin[]; pagination: unknown };

export function useFins(token: string | null, params: FinListParams) {
  return useQuery({
    queryKey: [...finsQueryKey, params],
    queryFn: async (): Promise<FinListCache> => {
      if (!token) throw new Error('You need to login again.');
      const response = await getFins(token, params);
      return { fins: response.data, pagination: response.pagination };
    },
    enabled: Boolean(token),
  });
}

export function usePublicFins(params: FinListParams) {
  return useQuery({
    queryKey: [...finsQueryKey, 'public', params],
    queryFn: async (): Promise<FinListCache> => {
      const response = await getFins(null, params);
      return { fins: response.data, pagination: response.pagination };
    },
  });
}

export function useCreateFin(token: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateFinRequest) => {
      if (!token) throw new Error('You need to login again.');
      return (await createFin(payload, token)).data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: finsQueryKey }),
  });
}

export function useUpdateFin(token: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: UpdateFinRequest }) => {
      if (!token) throw new Error('You need to login again.');
      return (await updateFin(id, payload, token)).data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: finsQueryKey }),
  });
}

export function useDeleteFin(token: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      if (!token) throw new Error('You need to login again.');
      await deleteFin(id, token);
      return id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: finsQueryKey }),
  });
}
