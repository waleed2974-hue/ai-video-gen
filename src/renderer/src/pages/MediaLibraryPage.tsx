import { Library } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { PhaseTwoPanel } from '../components/PhaseTwoPanel';

export function MediaLibraryPage() {
  return (
    <div className="animate-enter" data-testid="media-library-page">
      <PageHeader
        eyebrow="Asset workspace"
        title="Media Library"
        description="Stock clips are found and downloaded automatically for each video. A browsable library of saved clips and music is coming in a later update."
      />
      <PhaseTwoPanel
        icon={Library}
        title="Organize every production asset"
        description="A future update will let you browse, pick and reuse clips, images, music and brand assets yourself. For now, every video gets matching free footage from Pexels or Pixabay automatically."
        features={[
          'Scene and b-roll collections',
          'Music and sound-effect library',
          'Brand colors, fonts, and logo assets',
          'Drag-and-drop production assembly',
        ]}
      />
    </div>
  );
}
