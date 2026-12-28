import PaperTitleArt from './PaperTitleArt';

export default function FantasyWordmark({ lazy = false }: { lazy?: boolean }) {
  return (
    <span className="paper-art-heading paper-handwriting block">
      <span className="paper-title-label">Fantasy</span>
      <PaperTitleArt name="brand" lazy={lazy} />
    </span>
  );
}
