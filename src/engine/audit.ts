import {
  getAncestorPathNames,
  getFacetCounts,
  TAXONOMY_BY_ID,
  TAXONOMY_NODES,
} from '../data/taxonomy';
import type {
  AuditContradiction,
  ParentChildDistance,
  TaxonomyAuditReport,
} from '../types';

function dist2D(aId: string, bId: string): number {
  const a = TAXONOMY_BY_ID[aId];
  const b = TAXONOMY_BY_ID[bId];
  if (!a || !b) return 0;
  return Number(Math.hypot(a.x - b.x, a.y - b.y).toFixed(4));
}

function avgPairwiseDistance(ids: string[]): number {
  const pts = ids.map((id) => TAXONOMY_BY_ID[id]).filter(Boolean);
  if (pts.length < 2) return 0;
  let sum = 0;
  let pairs = 0;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      sum += Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
      pairs += 1;
    }
  }
  return Number((sum / Math.max(pairs, 1)).toFixed(4));
}

export function runTaxonomyAudit(): TaxonomyAuditReport {
  let orphanCount = 0;
  let crossFacetParentCount = 0;
  let maxDepth = 0;
  const parentChildDistances: ParentChildDistance[] = [];

  for (const node of TAXONOMY_NODES) {
    if (node.depth > maxDepth) maxDepth = node.depth;
    if (node.parent) {
      const parent = TAXONOMY_BY_ID[node.parent];
      if (!parent) {
        orphanCount += 1;
      } else {
        if (parent.facet !== node.facet) crossFacetParentCount += 1;
        parentChildDistances.push({
          childId: node.id,
          childName: node.name,
          parentId: parent.id,
          parentName: parent.name,
          facet: node.facet,
          distance: dist2D(node.id, parent.id),
        });
      }
    }
  }

  parentChildDistances.sort((a, b) => b.distance - a.distance);

  const contradictions: AuditContradiction[] = [
    {
      id: 'audit-iced-coffee',
      leafId: 'iced-frozen-coffee',
      leafName: TAXONOMY_BY_ID['iced-frozen-coffee'].name,
      facet: 'beverage',
      ancestorChain: getAncestorPathNames('iced-frozen-coffee'),
      conflictingAncestorId: 'hot-drinks',
      conflictingAncestorName: TAXONOMY_BY_ID['hot-drinks'].name,
      severity: 'always',
      embeddingDistance: dist2D('iced-frozen-coffee', 'hot-drinks'),
      summary:
        'Unconditional ancestor propagation tags every Iced Latte, Cold Brew, and Frappuccino as "Hot Drinks".',
      exampleItem: {
        id: 'trap-iced-latte',
        restaurant: 'Roast & Co.',
        country: 'GB',
        section: 'Cold Coffee',
        name: 'Iced Oat Milk Latte',
        description: 'Double espresso shaken over ice with creamy oat milk',
        price: '£4.80',
        dietaryFlags: ['Dairy-Free', 'Plant-Based'],
        sourceTag: 'ancestor-trap',
      },
    },
    {
      id: 'audit-mocktails',
      leafId: 'mocktails',
      leafName: TAXONOMY_BY_ID['mocktails'].name,
      facet: 'beverage',
      ancestorChain: getAncestorPathNames('mocktails'),
      conflictingAncestorId: 'cocktails',
      conflictingAncestorName: TAXONOMY_BY_ID['cocktails'].name,
      severity: 'always',
      embeddingDistance: dist2D('mocktails', 'cocktails'),
      summary:
        'Zero-proof mocktails inherit "Cocktails" despite sitting 0.216 away in the 2D embedding map (4th widest child-parent split).',
      exampleItem: {
        id: 'trap-virgin-mojito',
        restaurant: 'Bar La Esquina',
        country: 'ES',
        section: 'Zero-Proof & Mocktails',
        name: 'Virgin Passionfruit Mojito',
        description: 'Alcohol-free mocktail with fresh mint, lime, passionfruit puree, sparkling water',
        price: '€7.00',
        dietaryFlags: ['Low Alcohol'],
        sourceTag: 'ancestor-trap',
      },
    },
    {
      id: 'audit-na-beer',
      leafId: 'non-alcoholic-beer',
      leafName: TAXONOMY_BY_ID['non-alcoholic-beer'].name,
      facet: 'beverage',
      ancestorChain: getAncestorPathNames('non-alcoholic-beer'),
      conflictingAncestorId: 'beer',
      conflictingAncestorName: TAXONOMY_BY_ID['beer'].name,
      severity: 'always',
      embeddingDistance: dist2D('non-alcoholic-beer', 'beer'),
      summary:
        '0.0% Non-Alcoholic Beer inherits both "Beer" and "Beer & Cider", blending zero-proof SKUs into alcoholic category penetration.',
      exampleItem: {
        id: 'trap-na-beer',
        restaurant: 'The Red Lion',
        country: 'GB',
        section: 'Zero-Proof Drinks',
        name: 'Zero-Proof IPA (0.0%)',
        description: 'Non-alcoholic craft IPA with citrus hops, 0.0% ABV',
        price: '£5.20',
        dietaryFlags: ['Low Alcohol'],
        sourceTag: 'ancestor-trap',
      },
    },
    {
      id: 'audit-na-spirits',
      leafId: 'non-alcoholic-spirits',
      leafName: TAXONOMY_BY_ID['non-alcoholic-spirits'].name,
      facet: 'beverage',
      ancestorChain: getAncestorPathNames('non-alcoholic-spirits'),
      conflictingAncestorId: 'spirits-liqueurs',
      conflictingAncestorName: TAXONOMY_BY_ID['spirits-liqueurs'].name,
      severity: 'always',
      embeddingDistance: dist2D('non-alcoholic-spirits', 'spirits-liqueurs'),
      summary:
        'Non-Alcoholic Spirits climb into "Spirits & Liqueurs", inflating liquor counts with zero-proof botanical serves.',
      exampleItem: {
        id: 'trap-na-spirits',
        restaurant: 'Botanica Lounge',
        country: 'GB',
        section: 'Alcohol-Free Serves',
        name: 'Botanical Non-Alcoholic G&T',
        description: 'Distilled botanical non-alcoholic spirit over tonic with rosemary and grapefruit',
        price: '£8.50',
        dietaryFlags: ['Low Alcohol'],
        sourceTag: 'ancestor-trap',
      },
    },
    {
      id: 'audit-stir-fry',
      leafId: 'stir-fry',
      leafName: TAXONOMY_BY_ID['stir-fry'].name,
      facet: 'dish',
      ancestorChain: getAncestorPathNames('stir-fry'),
      conflictingAncestorId: 'meat-dishes',
      conflictingAncestorName: TAXONOMY_BY_ID['meat-dishes'].name,
      severity: 'conditional',
      embeddingDistance: dist2D('stir-fry', 'meat-dishes'),
      summary:
        '"Stir-Fry" is parented under "Meat Dishes" (3rd widest embedding gap at 0.410). Any Vegan or Tofu Stir-Fry inherits "Meat Dishes" alongside "Vegan".',
      exampleItem: {
        id: 'trap-vegan-stirfry',
        restaurant: 'Lotus Wok',
        country: 'CA',
        section: 'Mains · Plant-Based',
        name: 'Tofu & Broccoli Stir-Fry (Vegan)',
        description: 'Crispy organic tofu, charred broccoli, ginger garlic soy glaze, steamed rice',
        price: 'CA$18.00',
        dietaryFlags: ['Vegan', 'Vegetarian', 'Plant-Based'],
        sourceTag: 'ancestor-trap',
      },
    },
    {
      id: 'audit-savory-pie',
      leafId: 'pie',
      leafName: TAXONOMY_BY_ID['pie'].name,
      facet: 'dish',
      ancestorChain: getAncestorPathNames('pie'),
      conflictingAncestorId: 'desserts',
      conflictingAncestorName: TAXONOMY_BY_ID['desserts'].name,
      severity: 'conditional',
      embeddingDistance: dist2D('pie', 'desserts'),
      summary:
        'The only "Pie" node sits under "Desserts". On UK pub classics like Steak & Ale Pie (from The Red Lion in the blog), matching "Pie" leaks "Desserts" into mains.',
      exampleItem: {
        id: 'trap-steak-pie',
        restaurant: 'The Red Lion',
        country: 'GB',
        section: 'Pub Classics',
        name: 'Steak & Ale Pie',
        description: 'Slow-braised British beef in ale gravy under shortcrust pastry, creamy mash',
        price: '£15.50',
        sourceTag: 'european-blog',
      },
    },
  ];

  const asymmetries = [
    {
      title: 'Iced Tea vs. Iced & Frozen Coffee',
      detail:
        'Iced Tea is placed under Soft Drinks (avoiding Hot Drinks), whereas Iced & Frozen Coffee is placed under Hot Drinks — creating inconsistent temperature propagation across cold caffeinated beverages.',
    },
    {
      title: 'Cold Soup vs. Hot Drinks Parent Naming',
      detail:
        'Soups uses a temperature-neutral parent ("Soups" -> Hot Soup / Cold Soup), while Coffee/Tea uses a temperature-typed parent ("Hot Drinks") that breaks when cold variants live underneath.',
    },
    {
      title: 'Steak & Ale Pie vs. Single Dessert "Pie" Node',
      detail:
        'The blog’s own UK menu (The Red Lion) lists Steak & Ale Pie under Pub Classics, but the only "Pie" node is under Desserts — requiring an explicit SME routing rule to Savoury Bakes & Casseroles.',
    },
  ];

  const verifiedClusters = [
    {
      label: 'Wines cluster tightly (Blog §04 claim)',
      nodes: ['wine', 'red-wine', 'white-wine', 'rose-wine', 'sparkling-wine', 'dessert-fortified-wine'],
      avgPairwiseDistance: avgPairwiseDistance([
        'wine',
        'red-wine',
        'white-wine',
        'rose-wine',
        'sparkling-wine',
        'dessert-fortified-wine',
      ]),
    },
    {
      label: 'Italian sits beside Pizza & Pasta (Blog §04 claim)',
      nodes: ['italian', 'pizza', 'pasta'],
      avgPairwiseDistance: avgPairwiseDistance(['italian', 'pizza', 'pasta']),
    },
    {
      label: 'Vegan sits beside Vegetarian (Blog §04 claim)',
      nodes: ['vegan', 'vegetarian'],
      avgPairwiseDistance: avgPairwiseDistance(['vegan', 'vegetarian']),
    },
  ];

  return {
    totalNodes: TAXONOMY_NODES.length,
    facetCounts: getFacetCounts(),
    maxDepth,
    orphanCount,
    crossFacetParentCount,
    contradictions,
    asymmetries,
    farthestPairs: parentChildDistances.slice(0, 10),
    verifiedClusters,
  };
}
