import {
  Armchair,
  Camera,
  HeartPulse,
  Laptop,
  Palette,
  Plane,
  Shirt,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'

const iconMap: Record<string, LucideIcon> = {
  Tech: Laptop,
  Home: Armchair,
  Travel: Plane,
  Style: Shirt,
  Hobby: Camera,
  Wellness: HeartPulse,
  Other: Sparkles,
}

export const categoryList = Object.keys(iconMap)

export function CategoryIcon({
  category,
  size = 'normal',
}: {
  category: string
  size?: 'small' | 'normal' | 'large'
}) {
  const Icon = iconMap[category] ?? Palette
  return (
    <span className={`category-icon cat-${category.toLowerCase()} icon-${size}`}>
      <Icon size={size === 'large' ? 23 : size === 'small' ? 14 : 18} strokeWidth={1.8} />
    </span>
  )
}
