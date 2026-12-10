'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';

export default function AppLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isFullscreenPanel =
    pathname?.startsWith('/dashboard') || pathname?.startsWith('/portal-control-ft');

  return (
    <div className="flex min-h-screen flex-col">
      {!isFullscreenPanel && <Navbar />}
      <main className="flex-1">{children}</main>
      {!isFullscreenPanel && <Footer />}
      <CartDrawer />
    </div>
  );
}
