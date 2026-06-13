import DailyPillsBar from '@/components/DailyPillsBar';

export default function DailyLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <DailyPillsBar />
      {children}
    </>
  );
}
