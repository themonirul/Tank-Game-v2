import React from 'react';
import { Scene } from '../Section/Scene';
import { theme } from '../../styles/theme';

export const Home: React.FC = () => {
  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', backgroundColor: theme.Color.Base.Surface[1], position: 'relative' }}>
      {/* 3D Canvas */}
      <Scene />
    </div>
  );
};
