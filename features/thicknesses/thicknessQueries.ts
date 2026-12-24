'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createThickness, deleteThickness, getThicknesses, updateThickness } from '@/lib/apis/thicknessesApi';
import {
  CreateThicknessRequest,
  Thickness,
  ThicknessListParams,
  UpdateThicknessRequest,
} from '@/lib/models/thickness';

export const thicknessesQueryKey = ['thicknesses'];

type ThicknessListCache = { thicknesses: Thickness[]; pagination: unknown };

export function useThicknesses(token: string | null, params: ThicknessListParams) {
  return useQuery({
    queryKey: [...thicknessesQueryKey, params],
    queryFn: async (): Promise<ThicknessListCache> => {
      if (!token) throw new Error('You need to login again.');
      const response = await getThicknesses(token, params);
      return { thicknesses: response.data, pagination: response.pagination };
    },
    enabled: Boolean(token),
  });
}

export function usePublicThicknesses(params: ThicknessListParams) {
  return useQuery({
    queryKey: [...thicknessesQueryKey, 'public', params],
    queryFn: async (): Promise<ThicknessListCache> => {
      const response = await getThicknesses(null, params);
      return { thicknesses: response.data, pagination: response.pagination };
    },
  });
}

export function useCreateThickness(token: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateThicknessRequest) => {
      if (!token) throw new Error('You need to login again.');
      return (await createThickness(payload, token)).data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: thicknessesQueryKey }),
  });
}

export function useUpdateThickness(token: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: UpdateThicknessRequest }) => {
      if (!token) throw new Error('You need to login again.');
      return (await updateThickness(id, payload, token)).data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: thicknessesQueryKey }),
  });
}

export function useDeleteThickness(token: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      if (!token) throw new Error('You need to login again.');
      await deleteThickness(id, token);
      return id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: thicknessesQueryKey }),
  });
}
