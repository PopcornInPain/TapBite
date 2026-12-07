import { useState } from 'react';
import type { Snack } from '../types';

interface SnackAvatarProps {
  snack: Pick<Snack, 'name' | 'emoji' | 'image_url'>;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SnackAvatarProps['size']>, string> = {
  sm: 'h-10 w-10 text-xl rounded-xl',
  md: 'h-12 w-12 text-2xl rounded-2xl',
  lg: 'h-16 w-16 text-4xl rounded-2xl',
  xl: 'h-24 w-24 text-5xl rounded-3xl',
};

export function SnackAvatar({ snack, size = 'md', className = '' }: SnackAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(snack.image_url) && failedUrl !== snack.image_url;

  if (showImage && snack.image_url) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden bg-zinc-900/90 border border-white/10 ${SIZE_CLASSES[size]} ${className}`}
      >
        <img
          src={snack.image_url}
          alt={snack.name}
          onError={() => setFailedUrl(snack.image_url)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center bg-zinc-900/90 border border-white/10 shadow-inner select-none ${SIZE_CLASSES[size]} ${className}`}
      aria-label={snack.name}
    >
      <span>{snack.emoji || '🍿'}</span>
    </div>
  );
}
