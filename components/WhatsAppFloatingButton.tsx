'use client';

import { usePathname } from 'next/navigation';
import { FaWhatsapp } from 'react-icons/fa6';

const WHATSAPP_NUMBER = '201234567890';
const WHATSAPP_MESSAGE = 'Hello Dive Pro, I would like to ask about your products.';

export default function WhatsAppFloatingButton() {
  const pathname = usePathname();

  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Dive Pro on WhatsApp"
      title="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_8px_24px_rgba(37,211,102,0.4)] transition-all duration-300 hover:scale-110 hover:bg-[#1ebe5d] hover:shadow-[0_12px_28px_rgba(37,211,102,0.5)] focus:outline-none focus:ring-4 focus:ring-[#25D366]/35 md:bottom-6 md:right-6"
    >
      <FaWhatsapp className="h-7 w-7" />
    </a>
  );
}
