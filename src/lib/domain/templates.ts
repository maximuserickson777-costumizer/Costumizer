import type { ItemCategory, ItemMode, PackingCategory } from './types'

export interface TemplateItem {
  name: string
  category: ItemCategory
  mode: ItemMode
}

export interface CosplayTemplate {
  id: string
  name: string
  emoji: string
  description: string
  items: TemplateItem[]
}

export const COSPLAY_TEMPLATES: CosplayTemplate[] = [
  {
    id: 'blank',
    name: 'Blank canvas',
    emoji: '✨',
    description: 'Start from scratch and add elements as you go.',
    items: [],
  },
  {
    id: 'sewn-wig',
    name: 'Sewn Outfit + Wig',
    emoji: '🧵',
    description: 'Great for fabric-focused characters with styled hair.',
    items: [
      { name: 'Base wig & styling', category: 'wig', mode: 'buy' },
      { name: 'Main outfit / top & bottom', category: 'clothing', mode: 'make' },
      { name: 'Fabric, interfacing & trim', category: 'materials', mode: 'buy' },
      { name: 'Shoes / boots', category: 'shoes', mode: 'buy' },
      { name: 'Jewelry & small accessories', category: 'accessories', mode: 'buy' },
      { name: 'Makeup & contact lenses', category: 'makeup', mode: 'buy' },
    ],
  },
  {
    id: 'armor-prop',
    name: 'Armor & Prop Build',
    emoji: '🛡️',
    description: 'EVA foam, 3D prints, paint, and undersuit essentials.',
    items: [
      { name: 'EVA foam / Worbla & contact cement', category: 'materials', mode: 'buy' },
      { name: 'Chestplate & pauldrons', category: 'armor', mode: 'make' },
      { name: 'Gauntlets & greaves', category: 'armor', mode: 'make' },
      { name: 'Signature weapon / hero prop', category: 'props', mode: 'make' },
      { name: 'Undersuit / base clothing', category: 'clothing', mode: 'buy' },
      { name: 'Strapping, buckles & Velcro', category: 'materials', mode: 'buy' },
      { name: 'Boots / shoe covers', category: 'shoes', mode: 'make' },
      { name: 'Wig & makeup', category: 'wig', mode: 'buy' },
    ],
  },
  {
    id: 'bought-styled',
    name: 'Bought & Styled',
    emoji: '🛍️',
    description: 'Ordering a base costume and upgrading fit, wig, and details.',
    items: [
      { name: 'Base costume set', category: 'clothing', mode: 'buy' },
      { name: 'Wig (cut & style)', category: 'wig', mode: 'buy' },
      { name: 'Shoes', category: 'shoes', mode: 'buy' },
      { name: 'Contact lenses & makeup', category: 'makeup', mode: 'buy' },
      { name: 'Main prop / accessory', category: 'props', mode: 'buy' },
    ],
  },
  {
    id: 'competition',
    name: 'Competition Build',
    emoji: '🏆',
    description: 'Full craftsmanship checklist including lining, details & build book.',
    items: [
      { name: 'Pattern drafting & mockup', category: 'clothing', mode: 'make' },
      { name: 'Primary garment construction', category: 'clothing', mode: 'make' },
      { name: 'Embroidery / trim / surface details', category: 'accessories', mode: 'make' },
      { name: 'Armor / structured pieces', category: 'armor', mode: 'make' },
      { name: 'Hero prop', category: 'props', mode: 'make' },
      { name: 'Custom styled wig', category: 'wig', mode: 'make' },
      { name: 'Footwear', category: 'shoes', mode: 'make' },
      { name: 'Makeup & contacts', category: 'makeup', mode: 'buy' },
    ],
  },
]

export const CON_EMERGENCY_KIT: { title: string; category: PackingCategory }[] = [
  { title: 'Wig cap, bobby pins & wig brush', category: 'emergency' },
  { title: 'Safety pins & mini travel sewing kit', category: 'emergency' },
  { title: 'Superglue / E6000 / mini hot glue sticks', category: 'emergency' },
  { title: 'Spirit gum / fashion tape / Velcro strips', category: 'emergency' },
  { title: 'Blister bandages & pain reliever', category: 'emergency' },
  { title: 'Portable phone charger & cable', category: 'personal' },
  { title: 'Makeup touch-up kit & blotting paper', category: 'emergency' },
  { title: 'Contact lens case & saline solution', category: 'personal' },
  { title: 'Reusable water bottle & protein snacks', category: 'personal' },
  { title: 'Convention badge, ID & cash/card', category: 'personal' },
]
