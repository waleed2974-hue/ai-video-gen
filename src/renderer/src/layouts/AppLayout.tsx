import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import { useProjectsStore } from '../stores/projects-store';
import { useProvidersStore } from '../stores/providers-store';
import { usePipelineStore } from '../stores/pipeline-store';

export function AppLayout() {
  const location = useLocation();
  const scrollRef = useRef<HTMLDivElement>(null);
  const loadProjects = useProjectsStore((state) => state.loadProjects);
  const loadProviders = useProvidersStore((state) => state.loadProviders);
  const connectPipeline = usePipelineStore((state) => state.connect);

  useEffect(() => connectPipeline(), [connectPipeline]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    void loadProviders();
  }, [loadProviders]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, left: 0 });
  }, [location.pathname]);

  return (
    <div
      className="flex h-screen min-w-0 overflow-hidden bg-canvas text-ink"
      data-testid="app-shell"
    >
      <Sidebar />

      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="surface-grid absolute inset-0 opacity-30" />
          <div className="absolute -top-52 -right-36 size-[620px] rounded-full bg-ember/[0.055] blur-[130px]" />
          <div className="absolute bottom-[-280px] left-1/4 size-[560px] rounded-full bg-violet/[0.045] blur-[140px]" />
        </div>

        <div
          ref={scrollRef}
          data-testid="content-scroll"
          className="relative min-h-0 flex-1 overflow-y-auto"
        >
          <div className="mx-auto w-full max-w-[1480px] px-7 py-7 2xl:px-10 2xl:py-9">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}
