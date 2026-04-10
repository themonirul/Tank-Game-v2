import React from 'react';
import { motion } from 'framer-motion';
import { theme, mergeStyles } from '../../styles/theme';

interface ButtonProps {
  children?: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'S' | 'M' | 'L';
  style?: React.CSSProperties;
}

export const Button: React.FC<ButtonProps> = ({ children, onClick, variant = 'primary', size = 'M', style }) => {
  const baseStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: 'none',
    borderRadius: theme.Radius.Full,
    cursor: 'pointer',
    outline: 'none',
    position: 'relative',
    overflow: 'hidden',
    ...theme.Type.Readable.Body[size],
    fontWeight: 600,
    transition: `all ${theme.Motion.Base}ms ease`,
  };

  const sizeStyles = {
    S: { padding: `${theme.Space.S}px ${theme.Space.M}px` },
    M: { padding: `${theme.Space.M}px ${theme.Space.L}px` },
    L: { padding: `${theme.Space.L}px ${theme.Space.XL}px` },
  };

  const variantStyles = {
    primary: {
      backgroundColor: theme.Color.Accent.Surface[1],
      color: theme.Color.Accent.Content[1],
      boxShadow: theme.Effect.Shadow.Drop[1],
    },
    secondary: {
      backgroundColor: theme.Color.Base.Surface[3],
      color: theme.Color.Base.Content[1],
    },
    ghost: {
      backgroundColor: 'transparent',
      color: theme.Color.Base.Content[1],
    }
  };

  const finalStyle = mergeStyles(baseStyle, sizeStyles[size], variantStyles[variant], style);

  return (
    <motion.button
      style={finalStyle}
      onClick={onClick}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
    >
      {children}
    </motion.button>
  );
};
