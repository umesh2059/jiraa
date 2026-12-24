import TopNav from '@/components/TopNav';

export default function ProjectsLayout({ children }) {
  return (
    <>
      <TopNav />
      {children}
    </>
  );
}
