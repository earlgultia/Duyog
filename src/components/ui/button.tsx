import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'

type ButtonVariant = 'primary' | 'secondary' | 'ghost'
type ButtonSize = 'default' | 'lg'
type CommonProps = { variant?: ButtonVariant; size?: ButtonSize; children: ReactNode; className?: string }
type AsButton = CommonProps & ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: false }
type AsLink = CommonProps & LinkProps

export const Button = forwardRef<HTMLButtonElement, AsButton>(function Button(
  { variant = 'primary', size = 'default', className = '', children, ...props }, ref,
) {
  return <button ref={ref} className={`button button-${variant} button-${size} ${className}`} {...props}>{children}</button>
})

export function ButtonLink({ variant = 'primary', size = 'default', className = '', children, ...props }: AsLink) {
  return <Link className={`button button-${variant} button-${size} ${className}`} {...props}>{children}</Link>
}

