import type { Metadata } from 'next';
import { Geist_Mono, Noto_Sans_KR } from 'next/font/google';
import './globals.css';

const notoSansKr = Noto_Sans_KR({
  variable: '--font-noto-sans-kr',
  subsets: ['latin'],
  display: 'swap',
});
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: '자산플로우 | PC 자산 관리',
  description:
    'PC와 노트북의 현재 위치, 사용자, 사양과 이동 이력을 한눈에 관리합니다.',
  openGraph: {
    title: '자산플로우 | PC 자산 관리',
    description: 'PC 자산의 위치와 이력을 한눈에',
    images: [
      {
        url: '/og.png',
        width: 1672,
        height: 941,
        alt: '자산플로우 PC 자산 관리 대시보드',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: '자산플로우 | PC 자산 관리',
    description: 'PC 자산의 위치와 이력을 한눈에',
    images: ['/og.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body
        className={`${notoSansKr.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
