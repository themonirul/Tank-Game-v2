import React, { useEffect, useRef } from 'react';
import { Engine } from '../../game/Engine';

export const Canvas3D: React.FC = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<Engine | null>(null);

    useEffect(() => {
        if (containerRef.current && !engineRef.current) {
            engineRef.current = new Engine(containerRef.current);
        }

        return () => {
            if (engineRef.current) {
                engineRef.current.dispose();
                engineRef.current = null;
            }
        };
    }, []);

    return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
};
