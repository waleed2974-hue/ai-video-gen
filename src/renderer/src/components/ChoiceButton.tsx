import type { ReactNode } from 'react';

interface ChoiceButtonProps {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  testId?: string;
  className?: string;
}

export function ChoiceButton({
  selected,
  onClick,
  children,
  testId,
  className = '',
}: ChoiceButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-testid={testId}
      onClick={onClick}
      className={['chip', selected ? 'chip-selected' : '', className].join(' ')}
    >
      {children}
    </button>
  );
}
