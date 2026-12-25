import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  className = '',
  disabled,
  children,
  ...rest
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 h-[44px] px-5 font-sans font-semibold text-[15px] tracking-wide transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 chamfer-btn';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-redline text-white hover:bg-[#ff1b14]',
    secondary: 'bg-carbon text-chrome border border-steel hover:border-chrome/40 hover:bg-[#1b1e24]',
    ghost: 'bg-transparent text-muted hover:text-chrome hover:bg-steel/30'
  };

  return (
    <button
      type="button"
      disabled={disabled}
      className={`${base} ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
