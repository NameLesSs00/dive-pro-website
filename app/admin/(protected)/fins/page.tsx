'use client';

import AdminValueResourcePage from '@/components/admin/AdminValueResourcePage';
import { createFin, deleteFin, getFins, updateFin } from '@/lib/apis/finsApi';

export default function AdminFinsPage() {
  return (
    <AdminValueResourcePage
      title="Fins"
      description="Manage fin values available in product setup."
      queryKey={['fins']}
      list={getFins}
      create={createFin}
      update={updateFin}
      remove={deleteFin}
    />
  );
}
