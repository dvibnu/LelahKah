import { Suspense } from 'react';
import Klinik from '@/components/klinik';

export default function KlinikPage() {
  return (
    <Suspense fallback={null}>
      <Klinik />
    </Suspense>
  );
}
