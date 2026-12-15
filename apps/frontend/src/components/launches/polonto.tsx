'use client';

import { FC, useEffect } from 'react';
import { OpenSourceMediaEditor } from '@gitroom/frontend/components/launches/editor/editor.studio';
import { useLaunchStore } from '@gitroom/frontend/components/new-launch/store';

const Polonto: FC<{
  setMedia: (params: { id: string; path: string }[]) => void;
  type?: 'image' | 'video';
  closeModal: () => void;
  width?: number;
  height?: number;
}> = (props) => {
  const setActivateExitButton = useLaunchStore((e) => e.setActivateExitButton);

  useEffect(() => {
    setActivateExitButton(false);
    return () => {
      setActivateExitButton(true);
    };
  }, [setActivateExitButton]);

  return <OpenSourceMediaEditor {...props} />;
};

export default Polonto;
