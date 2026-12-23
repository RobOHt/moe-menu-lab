import type { PropagationGuardRule, SmeRule } from '../types';

export const DEFAULT_SME_RULES: SmeRule[] = [
  {
    id: 'sme-uk-chips',
    title: 'UK / Commonwealth "Chips" -> French Fries',
    countries: ['GB', 'IE', 'AU', 'NZ'],
    matchText: '\\bchips\\b',
    enabled: true,
    rationale: 'In UK, Ireland, Australia, and NZ menus, "chips" refers to thick-cut French fries, not packaged potato crisps.',
    effects: {
      itemType: 'French Fries / Chips',
      boostTags: ['fried-potato-sides', 'british'],
      blockTags: ['snacks'],
    },
  },
  {
    id: 'sme-us-chips',
    title: 'US "Chips" -> Potato Crisps (Snack)',
    countries: ['US'],
    matchText: '\\bchips\\b',
    enabled: true,
    rationale: 'In US deli and casual menus, standalone "chips" denotes packaged potato crisps unless qualified as "fish and chips".',
    effects: {
      itemType: 'Potato Chips / Crisps',
      boostTags: ['snacks'],
      blockTags: ['fried-potato-sides'],
    },
  },
  {
    id: 'sme-fr-entree',
    title: 'French "Entrée" -> Starter',
    countries: ['FR', 'BE', 'CH'],
    matchSection: 'entr[eé]e',
    enabled: true,
    rationale: 'In France, Belgium, and Francophone Switzerland, the "Entrées" section holds first-course starters, not mains.',
    effects: {
      menuPart: 'starter',
      boostTags: ['french'],
    },
  },
  {
    id: 'sme-us-entree',
    title: 'North American "Entrée" -> Main Course',
    countries: ['US', 'CA'],
    matchSection: 'entr[eé]e',
    enabled: true,
    rationale: 'In US and Canadian menus, "Entrees" denotes primary main courses rather than first-course starters.',
    effects: {
      menuPart: 'main',
    },
  },
  {
    id: 'sme-ca-caesar',
    title: 'Canadian Bar "Caesar" -> Vodka Clamato Cocktail',
    countries: ['CA'],
    matchText: '\\bcaesar\\b',
    matchSection: 'bar|cocktail|drink|beverage|taproom',
    enabled: true,
    rationale: 'On a Canadian bar or drink menu, a "Caesar" is a Clamato vodka cocktail rather than a Caesar salad.',
    effects: {
      menuPart: 'beverage',
      itemType: 'Cocktail',
      specialty: 'spirits_and_cocktails',
      boostTags: ['cocktails', 'umami'],
      blockTags: ['green-salad', 'salads'],
    },
  },
  {
    id: 'sme-margarita-pizza',
    title: 'Margarita / Margherita under Pizza Section -> Pizza',
    countries: ['*'],
    matchText: '\\bmarg(a|he)rita\\b',
    matchSection: 'pizza|rosse|bianche|forno|pizzeria',
    enabled: true,
    rationale: 'Section context disambiguates "Margarita" under Pizzas/Le Rosse from the tequila cocktail.',
    effects: {
      menuPart: 'main',
      itemType: 'Pizza',
      boostTags: ['pizza', 'italian', 'vegetarian', 'cheese'],
      blockTags: ['cocktails'],
    },
  },
  {
    id: 'sme-margarita-cocktail',
    title: 'Margarita under Cocktails / Bar -> Cocktail',
    countries: ['*'],
    matchText: '\\bmargarita\\b',
    matchSection: 'cocktail|bar|drink|spirit|beverage|happy hour',
    enabled: true,
    rationale: 'Section context disambiguates "Margarita" under Cocktails/Bar as a tequila citrus drink.',
    effects: {
      menuPart: 'beverage',
      itemType: 'Cocktail',
      specialty: 'spirits_and_cocktails',
      boostTags: ['cocktails', 'mexican', 'sour'],
      blockTags: ['pizza'],
    },
  },
  {
    id: 'sme-affogato-dessert',
    title: 'Affogato in Dessert Section -> Dessert + Espresso',
    countries: ['*'],
    matchText: '\\baffogato\\b',
    matchSection: 'dessert|dolci|sweet|gelato|pudding',
    enabled: true,
    rationale: 'Affogato straddles coffee and dessert; section header decides menu part while retaining both gelato and espresso tags.',
    effects: {
      menuPart: 'dessert',
      itemType: 'Frozen Dessert',
      boostTags: ['ice-cream-frozen-desserts', 'espresso-based-drinks', 'italian'],
    },
  },
  {
    id: 'sme-de-mittagstisch',
    title: 'German "Mittagstisch" -> Lunch + Set Menu Format',
    countries: ['DE', 'AT', 'CH'],
    matchSection: 'mittagstisch|mittagskarte',
    enabled: true,
    rationale: 'German "Mittagstisch" indicates weekday lunch specials, mapping day part to lunch and tagging prefixe/set menus.',
    effects: {
      menuPart: 'main',
      dayPart: 'lunch',
      boostTags: ['german', 'prefixe-set-menus'],
    },
  },
  {
    id: 'sme-uk-savory-pie',
    title: 'UK Pub Savory Pie -> Savoury Bakes (Block Dessert Pie)',
    countries: ['GB', 'IE', 'AU', 'NZ'],
    matchText: '\\bpie\\b',
    matchSection: 'pub|classic|main|dinner|lunch|grill',
    enabled: true,
    rationale: 'In the 186-node taxonomy, the only "Pie" node sits under Desserts; savory British pies (e.g. Steak & Ale Pie) must route to Savoury Bakes & Casseroles instead.',
    effects: {
      menuPart: 'main',
      itemType: 'Savory Pie',
      boostTags: ['savoury-bakes-casseroles', 'british'],
      blockTags: ['pie', 'desserts'],
    },
  },
  {
    id: 'sme-es-tapas',
    title: 'Spanish "Tapas y raciones" -> Starter + Small Plates',
    countries: ['ES'],
    matchSection: 'tapa|racion',
    enabled: true,
    rationale: 'Spanish tapas & raciones sections represent shareable small plates with dual portion pricing.',
    effects: {
      menuPart: 'starter',
      boostTags: ['tapas-small-plates', 'spanish'],
    },
  },
  {
    id: 'sme-fr-formule-midi',
    title: 'French "Formule midi" -> Lunch + Prefixe Set Menu',
    countries: ['FR', 'BE', 'CH'],
    matchSection: 'formule midi|menu du jour',
    enabled: true,
    rationale: 'French "Formule midi" denotes a fixed-price midday lunch set menu.',
    effects: {
      dayPart: 'lunch',
      boostTags: ['french', 'prefixe-set-menus'],
    },
  },
  {
    id: 'sme-dubai-chocolate',
    title: 'Viral Trend: "Dubai chocolate" -> Brownie & Bar + Pistachio',
    countries: ['*'],
    matchText: 'dubai chocolate',
    enabled: true,
    rationale: 'Emerging viral dessert trend from the Datassential blog: pistachio cream and kataifi pastry inside chocolate.',
    effects: {
      menuPart: 'dessert',
      itemType: 'Chocolate Bar / Confection',
      boostTags: ['brownie-bar', 'nuts-seeds', 'middle-eastern'],
    },
  },
];

export const DEFAULT_PROPAGATION_GUARDS: PropagationGuardRule[] = [
  {
    id: 'guard-iced-coffee-hot-drinks',
    leafId: 'iced-frozen-coffee',
    blockedAncestorIds: ['hot-drinks'],
    condition: 'always',
    severity: 'contradiction',
    summary: 'Block Hot Drinks ancestor on Iced & Frozen Coffee',
    explanation:
      'In #tx-data, iced-frozen-coffee has parent hot-drinks. Unconditional ancestor propagation labels every iced latte or frappuccino as a Hot Drink (whereas iced-tea sits cleanly under Soft Drinks).',
    enabled: true,
  },
  {
    id: 'guard-mocktails-cocktails',
    leafId: 'mocktails',
    blockedAncestorIds: ['cocktails'],
    condition: 'always',
    severity: 'contradiction',
    summary: 'Block Cocktails ancestor on Mocktails',
    explanation:
      'In #tx-data, mocktails has parent cocktails (2D distance 0.216). Propagating Cocktails onto zero-proof mocktails pollutes alcoholic beverage penetration metrics.',
    enabled: true,
  },
  {
    id: 'guard-na-beer',
    leafId: 'non-alcoholic-beer',
    blockedAncestorIds: ['beer', 'beer-cider'],
    condition: 'always',
    severity: 'contradiction',
    summary: 'Block alcoholic Beer ancestors on Non-Alcoholic Beer',
    explanation:
      'In #tx-data, non-alcoholic-beer climbs into beer and beer-cider. Guarding propagation keeps 0.0% NA beers segregated from alcoholic beer analytics.',
    enabled: true,
  },
  {
    id: 'guard-na-spirits',
    leafId: 'non-alcoholic-spirits',
    blockedAncestorIds: ['spirits-liqueurs'],
    condition: 'always',
    severity: 'contradiction',
    summary: 'Block Spirits & Liqueurs ancestor on Non-Alcoholic Spirits',
    explanation:
      'In #tx-data, non-alcoholic-spirits climbs into spirits-liqueurs. Blocking the alcoholic parent prevents zero-proof botanical serves from counting as liquor.',
    enabled: true,
  },
  {
    id: 'guard-stirfry-meat',
    leafId: 'stir-fry',
    blockedAncestorIds: ['meat-dishes'],
    condition: 'non_meat_context',
    severity: 'conditional',
    summary: 'Block Meat Dishes ancestor on Vegan / Vegetarian / Tofu Stir-Fry',
    explanation:
      'In #tx-data, stir-fry sits under meat-dishes (2D distance 0.410). When an item is vegan, vegetarian, or tofu-based with no meat protein, propagating Meat Dishes directly contradicts dietary tags.',
    enabled: true,
  },
  {
    id: 'guard-savory-pie-dessert',
    leafId: 'pie',
    blockedAncestorIds: ['desserts'],
    condition: 'savory_section',
    severity: 'conditional',
    summary: 'Block Desserts ancestor if Pie fires in a Savory / Pub Classics section',
    explanation:
      'In #tx-data, pie sits exclusively under desserts. On UK pub mains such as Steak & Ale Pie (from The Red Lion in the blog), raw ancestor propagation leaks Desserts into savory mains.',
    enabled: true,
  },
];

export function computeRulebookHash(
  rules: SmeRule[],
  guards: PropagationGuardRule[],
): string {
  const payload = JSON.stringify({
    rules: rules
      .filter((r) => r.enabled)
      .map((r) => [r.id, r.countries, r.matchText, r.matchSection, r.effects]),
    guards: guards
      .filter((g) => g.enabled)
      .map((g) => [g.id, g.leafId, g.blockedAncestorIds, g.condition]),
  });
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return 'rb_' + (hash >>> 0).toString(16).padStart(8, '0');
}

export function exportRulebookAsSkillMd(
  rules: SmeRule[],
  guards: PropagationGuardRule[],
): string {
  const hash = computeRulebookHash(rules, guards);
  const activeRules = rules.filter((r) => r.enabled);
  const activeGuards = guards.filter((g) => g.enabled);

  const lines: string[] = [
    '---',
    'name: global-menu-classification-rulebook',
    `version: ${hash}`,
    'description: Domain SME disambiguation rules and taxonomy ancestor-propagation guards for multilingual menu classification across 186 food taxonomy tags.',
    '---',
    '',
    '# Global Menu Classification Rulebook',
    '',
    '## Cache Key Specification',
    'Never key the classification cache on raw `item_text` alone. Always key on:',
    '```text',
    'sha256(country_code | normalized_section | normalized_item_text | rulebook_hash)',
    '```',
    '',
    `## Active SME Disambiguation Rules (${activeRules.length})`,
  ];

  for (const r of activeRules) {
    lines.push(`- **${r.title}** (\`${r.id}\`, countries: \`${r.countries.join(', ')}\`): ${r.rationale}`);
  }

  lines.push('', `## Active Ancestor Propagation Guards (${activeGuards.length})`);
  for (const g of activeGuards) {
    lines.push(
      `- **${g.summary}** (\`${g.leafId}\` -x-> \`${g.blockedAncestorIds.join(', ')}\`, condition: \`${g.condition}\`): ${g.explanation}`,
    );
  }

  return lines.join('\n') + '\n';
}
