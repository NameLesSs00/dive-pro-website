'use client';

import AdminValueResourcePage from '@/components/admin/AdminValueResourcePage';
import { createThickness, deleteThickness, getThicknesses, updateThickness } from '@/lib/apis/thicknessesApi';

export default function AdminThicknessesPage() {
  return (
    <AdminValueResourcePage
      title="Thicknesses"
      description="Manage wetsuit thickness values available in product setup."
      queryKey={['thicknesses']}
      list={getThicknesses}
      create={createThickness}
      update={updateThickness}
      remove={deleteThickness}
    />
  );
}
