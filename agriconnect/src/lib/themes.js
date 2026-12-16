// One place for the three role colour themes.
// (Full class names are written out so Tailwind can find them.)
export const THEMES = {
  farmer: {
    label: 'Farmer',
    emoji: '🧑‍🌾',
    header: 'bg-farm-600',
    button: 'bg-farm-600 hover:bg-farm-700',
    soft: 'bg-farm-50 text-farm-800 border-farm-200',
    accent: 'text-farm-700',
    activeNav: 'bg-farm-600 text-white',
  },
  customer: {
    label: 'Customer',
    emoji: '🛒',
    header: 'bg-shop-600',
    button: 'bg-shop-600 hover:bg-shop-700',
    soft: 'bg-shop-50 text-shop-700 border-shop-200',
    accent: 'text-shop-700',
    activeNav: 'bg-shop-600 text-white',
  },
  hub: {
    label: 'Hub Partner',
    emoji: '🏪',
    header: 'bg-hub-600',
    button: 'bg-hub-600 hover:bg-hub-700',
    soft: 'bg-hub-50 text-hub-700 border-hub-100',
    accent: 'text-hub-700',
    activeNav: 'bg-hub-600 text-white',
  },
}
