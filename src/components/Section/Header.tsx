import React from 'react';
import { getStyle } from '../../styles/theme';
import { Moon, Sun } from 'lucide-react';

interface HeaderProps {
    isDark: boolean;
    toggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({ isDark, toggleTheme }) => {
    const styles = getStyle(isDark);

    return (
        <header style={styles.header}>
            <h1 style={styles.title}>Low Poly World</h1>
            <div 
                onClick={toggleTheme} 
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
            >
                {isDark ? <Sun size={24} /> : <Moon size={24} />}
            </div>
        </header>
    );
};
