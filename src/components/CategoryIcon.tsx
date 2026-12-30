import React from 'react';
import {
  EyeOff,
  Flame,
  Gamepad2,
  Gavel,
  Hand,
  Heart,
  PartyPopper,
  Scale,
  Shuffle,
  Sparkles,
  Star,
  Timer,
  Users,
  Zap,
} from 'lucide-react';

interface CategoryIconProps {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ name, className = 'h-5 w-5', style }) => {
  switch (name) {
    case 'PartyPopper': return <PartyPopper className={className} style={style} />;
    case 'Hand': return <Hand className={className} style={style} />;
    case 'Users': return <Users className={className} style={style} />;
    case 'Flame': return <Flame className={className} style={style} />;
    case 'Heart': return <Heart className={className} style={style} />;
    case 'Zap': return <Zap className={className} style={style} />;
    case 'Scale': return <Scale className={className} style={style} />;
    case 'Sparkles': return <Sparkles className={className} style={style} />;
    case 'Timer': return <Timer className={className} style={style} />;
    case 'EyeOff': return <EyeOff className={className} style={style} />;
    case 'Gavel': return <Gavel className={className} style={style} />;
    case 'Gamepad2': return <Gamepad2 className={className} style={style} />;
    case 'Star': return <Star className={className} style={style} />;
    case 'Shuffle': return <Shuffle className={className} style={style} />;
    default: return <PartyPopper className={className} style={style} />;
  }
};
