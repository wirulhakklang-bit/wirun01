import {
  Briefcase,
  Car,
  Coffee,
  Coins,
  CreditCard,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  PiggyBank,
  Plane,
  Repeat,
  ShoppingBag,
  Smartphone,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';

interface CategoryIconProps {
  name: string;
  className?: string;
}

export function CategoryIcon({ name, className = 'w-5 h-5' }: CategoryIconProps) {
  switch (name) {
    case 'wallet':
      return <Wallet className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'gift':
      return <Gift className={className} />;
    case 'trending-up':
      return <TrendingUp className={className} />;
    case 'coins':
      return <Coins className={className} />;
    case 'utensils':
      return <Utensils className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'heart-pulse':
      return <HeartPulse className={className} />;
    case 'film':
      return <Film className={className} />;
    case 'smartphone':
      return <Smartphone className={className} />;
    case 'graduation-cap':
      return <GraduationCap className={className} />;
    case 'plane':
      return <Plane className={className} />;
    case 'credit-card':
      return <CreditCard className={className} />;
    case 'piggy-bank':
      return <PiggyBank className={className} />;
    case 'repeat':
      return <Repeat className={className} />;
    default:
      return <Tag className={className} />;
  }
}
