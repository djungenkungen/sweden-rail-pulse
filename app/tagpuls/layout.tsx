/**
 * Sweden Rail Pulse - Main app page layout
 */

export const metadata = {
  title: 'Sweden Rail Pulse',
  description: 'Live visualization of Swedish long-distance trains',
};

export default function TagpulsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
    </>
  );
}
