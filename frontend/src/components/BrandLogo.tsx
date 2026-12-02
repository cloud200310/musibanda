import { Link } from 'react-router-dom'

type BrandLogoProps = {
  to?: string
  className?: string
  imageClassName?: string
  onClick?: () => void
}

export default function BrandLogo({
  to = '/',
  className = '',
  imageClassName = 'h-16 w-auto',
  onClick,
}: BrandLogoProps) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={`inline-flex items-center ${className}`}
      aria-label="Musibanda home"
    >
      <img
        src="/logo1.png"
        alt="Musibanda"
        className={`block max-w-full object-contain ${imageClassName}`}
      />
    </Link>
  )
}
