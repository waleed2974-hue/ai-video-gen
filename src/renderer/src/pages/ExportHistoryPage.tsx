import { useEffect } from 'react';
import { Clapperboard, FolderOpen, History, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { formatDateTime } from '../services/format';
import { usePipelineStore } from '../stores/pipeline-store';
import { useProjectsStore } from '../stores/projects-store';

export function ExportHistoryPage() {
  const projects = useProjectsStore((state) => state.projects);
  const loadProjects = useProjectsStore((state) => state.loadProjects);
  const openVideo = usePipelineStore((state) => state.openVideo);
  const showInFolder = usePipelineStore((state) => state.showInFolder);
  const error = usePipelineStore((state) => state.error);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const videos = projects
    .filter((p) => p.status === 'ready' && p.outputPath)
    .sort((a, b) => (b.generatedAt ?? '').localeCompare(a.generatedAt ?? ''));

  return (
    <div className="animate-enter" data-testid="export-history-page">
      <PageHeader
        eyebrow="Delivery"
        title="Export History"
        description="Every finished video, newest first. Files are saved in your Videos\ReelForge folder with a matching .srt caption file."
      />

      {error ? <p className="mb-4 text-[11px] text-coral">{error}</p> : null}

      {videos.length === 0 ? (
        <EmptyState
          icon={History}
          title="No finished videos yet"
          description="Create a project and press Generate Video. Finished videos appear here."
          action={
            <Link to="/create" className="btn btn-secondary h-9 text-[12px]">
              <Clapperboard className="size-3.5" />
              Create a video
            </Link>
          }
        />
      ) : (
        <section className="panel divide-y divide-line/60">
          {videos.map((project) => (
            <div key={project.id} className="flex flex-wrap items-center gap-4 px-5 py-4" data-testid="export-row">
              <div className="min-w-0 flex-1">
                <Link to={`/projects/${project.id}`} className="text-[13px] font-semibold text-ink hover:underline">
                  {project.title}
                </Link>
                <p className="mt-1 truncate text-[10px] text-subtle" title={project.outputPath ?? ''}>
                  {project.generatedAt ? formatDateTime(project.generatedAt) : ''}
                  {project.videoDuration ? ` · ${Math.round(project.videoDuration)}s` : ''} · 9:16 MP4 ·{' '}
                  {project.outputPath}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn btn-primary h-9 text-[11px]" onClick={() => void openVideo(project.id)}>
                  <Play className="size-3.5" />
                  Play
                </button>
                <button type="button" className="btn btn-secondary h-9 text-[11px]" onClick={() => void showInFolder(project.id)}>
                  <FolderOpen className="size-3.5" />
                  Show in folder
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
