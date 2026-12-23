import rawTaxonomyJson from './rawTaxonomy.json';
import type { FacetId, RawTaxonomyNode, TaxonomyNode } from '../types';

export const FACET_META: Record<
  FacetId,
  { label: string; color: string; bg: string }
> = {
  beverage: { label: 'Beverage', color: '#2F5E82', bg: '#E8F0F6' },
  cuisine: { label: 'Cuisine', color: '#B5622D', bg: '#F7EBE3' },
  dietary: { label: 'Dietary', color: '#2E6B4E', bg: '#E6F2EC' },
  dish: { label: 'Dish', color: '#6E4C85', bg: '#F0EAF5' },
  flavor: { label: 'Flavor', color: '#B34B3A', bg: '#F9E8E5' },
  ingredient: { label: 'Ingredient', color: '#8A6D2F', bg: '#F5EFE1' },
  'menu-format': { label: 'Menu Format', color: '#4B5563', bg: '#ECEEF0' },
};

export const FACET_ORDER: FacetId[] = [
  'dish',
  'beverage',
  'cuisine',
  'dietary',
  'ingredient',
  'flavor',
  'menu-format',
];

const RAW_NODES = rawTaxonomyJson as RawTaxonomyNode[];

const rawById = new Map<string, RawTaxonomyNode>();
const childrenMap = new Map<string, string[]>();

for (const node of RAW_NODES) {
  rawById.set(node.id, node);
  childrenMap.set(node.id, []);
}

for (const node of RAW_NODES) {
  if (node.parent && childrenMap.has(node.parent)) {
    childrenMap.get(node.parent)!.push(node.id);
  }
}

function computeAncestors(id: string): string[] {
  const out: string[] = [];
  let cur = rawById.get(id);
  while (cur && cur.parent) {
    out.push(cur.parent);
    cur = rawById.get(cur.parent);
  }
  return out;
}

export const TAXONOMY_NODES: TaxonomyNode[] = RAW_NODES.map((node) => {
  const ancestors = computeAncestors(node.id);
  return {
    ...node,
    depth: ancestors.length + 1,
    children: childrenMap.get(node.id) ?? [],
    ancestors,
  };
});

export const TAXONOMY_BY_ID: Record<string, TaxonomyNode> = Object.fromEntries(
  TAXONOMY_NODES.map((n) => [n.id, n]),
);

export function getTaxonomyNode(id: string): TaxonomyNode | undefined {
  return TAXONOMY_BY_ID[id];
}

export function getAncestorPathNames(id: string): string[] {
  const node = TAXONOMY_BY_ID[id];
  if (!node) return [];
  return [...node.ancestors]
    .reverse()
    .map((aid) => TAXONOMY_BY_ID[aid]?.name ?? aid)
    .concat(node.name);
}

export function getFacetCounts(): Record<FacetId, number> {
  const counts: Record<FacetId, number> = {
    beverage: 0,
    cuisine: 0,
    dietary: 0,
    dish: 0,
    flavor: 0,
    ingredient: 0,
    'menu-format': 0,
  };
  for (const node of TAXONOMY_NODES) {
    counts[node.facet] += 1;
  }
  return counts;
}

/**
 * Rich multilingual culinary lexical/semantic profiles for the 186 taxonomy tags.
 * Covers English, German, Spanish, French, Italian, and regional menu phrasing
 * so BM25 lexical matching and semantic concept scoring operate authentically
 * across European and North American menus.
 */
export const TAG_LEXICON: Record<string, string[]> = {
  // BEVERAGES
  'beer-cider': ['beer', 'cider', 'bier', 'cerveza', 'biere', 'birra', 'draught', 'draft', 'pint'],
  beer: ['beer', 'bier', 'cerveza', 'biere', 'birra', 'pilsner', 'ipa', 'stout', 'porter', 'pint', 'caña'],
  ale: ['ale', 'ipa', 'pale ale', 'amber ale', 'bitter', 'craft ale', 'weissbier'],
  lager: ['lager', 'pilsner', 'pils', 'helles', 'export', 'estella', 'peroni', 'kronenbourg'],
  'non-alcoholic-beer': [
    'non-alcoholic beer',
    'zero-proof ipa',
    'zero proof beer',
    'alcohol-free beer',
    'alkoholfrei bier',
    'sin alcohol cerveza',
    '0.0% beer',
    '0.0 ipa',
    'na beer',
    'na ipa',
  ],
  'other-beer': ['radler', 'shandy', 'sour beer', 'wheat beer', 'hefeweizen', 'stout', 'porter'],
  cider: ['cider', 'cidre', 'sidra', 'apfelwein', 'apple cider', 'pear cider'],
  'hard-seltzer': ['hard seltzer', 'seltzer', 'spiked seltzer'],
  cocktails: [
    'cocktail',
    'cocktails',
    'margarita',
    'mojito',
    'negroni',
    'spritz',
    'aperol',
    'martini',
    'caesar',
    'bloody mary',
    'old fashioned',
    'gin tonic',
    'g&t',
    'vodka',
    'tequila',
    'mezcal',
    'daiquiri',
    'sangria',
    'bellini',
  ],
  mocktails: [
    'mocktail',
    'mocktails',
    'virgin mojito',
    'virgin',
    'zero-proof cocktail',
    'alcohol-free cocktail',
    'no-abv cocktail',
    'sans alcool',
    'sin alcohol cocktail',
    'temperance',
  ],
  'dairy-yogurt-drinks': ['lassi', 'ayran', 'kefir', 'yogurt drink', 'milk drink'],
  milkshake: ['milkshake', 'shake', 'malt', 'malted', 'batido'],
  'hot-drinks': ['hot drink', 'warm drink', 'heissgetranke', 'boissons chaudes', 'bevande calde'],
  'espresso-based-drinks': [
    'espresso',
    'latte',
    'cappuccino',
    'cortado',
    'flat white',
    'macchiato',
    'americano',
    'mocha',
    'affogato',
    'caffe',
    'kaffee',
    'cafe creme',
  ],
  'hot-brewed-coffee': ['brewed coffee', 'filter coffee', 'drip coffee', 'kaffee', 'cafe filtre', 'pour over'],
  'hot-chocolate': ['hot chocolate', 'cocoa', 'chocolat chaud', 'heisse schokolade', 'cioccolata calda'],
  'hot-tea': ['hot tea', 'earl grey', 'chamomile', 'green tea', 'mint tea', 'the chaud', 'tee', 'chai'],
  'iced-frozen-coffee': [
    'iced coffee',
    'iced latte',
    'cold brew',
    'frappe',
    'frappuccino',
    'frozen coffee',
    'eiskaffee',
    'cafe glace',
    'caffe freddo',
    'iced oat milk latte',
    'iced americano',
  ],
  'juices-smoothies': ['juice', 'smoothie', 'jus', 'saft', 'zumo', 'succo'],
  juice: ['orange juice', 'apple juice', 'fresh juice', 'zumo', 'jus d orange', 'apfelsaft'],
  smoothie: ['smoothie', 'acai smoothie', 'berry smoothie', 'protein smoothie'],
  'soft-drinks': ['soft drink', 'soda', 'cola', 'fanta', 'sprite', 'tonic', 'ginger beer', 'refresco'],
  'iced-tea': ['iced tea', 'ice tea', 'eistee', 'the glace', 'te freddo', 'peach iced tea', 'arnold palmer'],
  lemonade: ['lemonade', 'limonade', 'limonada', 'citron presse'],
  soda: ['soda', 'cola', 'coke', 'pepsi', 'sprite', 'root beer', 'ginger ale', 'spezi'],
  'sparkling-water': ['sparkling water', 'san pellegrino', 'perrier', 'mineralwasser', 'agua con gas', 'eau gazeuse'],
  'sport-energy-drink': ['energy drink', 'red bull', 'sports drink', 'electrolyte'],
  'spirits-liqueurs': ['whisky', 'whiskey', 'bourbon', 'scotch', 'gin', 'rum', 'vodka', 'tequila', 'brandy', 'cognac', 'amaro', 'limoncello', 'grappa', 'schnapps', 'liqueur'],
  'non-alcoholic-spirits': [
    'non-alcoholic spirit',
    'non-alcoholic gin',
    'zero-proof gin',
    'botanical non-alcoholic',
    'seedlip',
    'alcohol-free gin',
    'na g&t',
    'na gin',
    'zero-proof botanical',
  ],
  wine: ['wine', 'wein', 'vin', 'vino', 'house wine', 'carafe'],
  'dessert-fortified-wine': ['port', 'sherry', 'sauternes', 'madeira', 'marsala', 'icewine', 'moscatel'],
  'red-wine': ['red wine', 'cabernet', 'merlot', 'pinot noir', 'chianti', 'rioja', 'malbec', 'syrah', 'barolo', 'rotwein', 'vin rouge', 'vino tinto'],
  'rose-wine': ['rose wine', 'rosé', 'vin rose', 'vino rosado', 'provence rose'],
  'sparkling-wine': ['prosecco', 'champagne', 'cava', 'cremant', 'sekt', 'franciacorta', 'sparkling wine'],
  'white-wine': ['white wine', 'chardonnay', 'sauvignon blanc', 'riesling', 'pinot grigio', 'albariño', 'weisswein', 'vin blanc', 'vino blanco'],

  // CUISINES
  afghan: ['afghan', 'kabuli', 'mantu', 'bolani'],
  african: ['african', 'jollof', 'injera', 'ethiopian', 'moroccan', 'tagine', 'peri peri'],
  americas: ['latin', 'pan-american', 'south american', 'north american'],
  american: ['american', 'buffalo', 'bbq', 'mac and cheese', 'philly', 'cajun', 'southern', 'diner', 'cheeseburger'],
  argentinian: ['argentinian', 'chimichurri', 'asado', 'empanada', 'milanesa'],
  brazilian: ['brazilian', 'feijoada', 'picanha', 'pao de queijo', 'caipirinha'],
  colombian: ['colombian', 'arepa', 'bandeja paisa', 'patacones'],
  mexican: ['mexican', 'taco', 'burrito', 'quesadilla', 'enchilada', 'guacamole', 'al pastor', 'carnitas', 'salsa', 'jalapeno', 'chipotle', 'margarita'],
  peruvian: ['peruvian', 'ceviche', 'lomo saltado', 'aji amarillo', 'causa'],
  venezuelan: ['venezuelan', 'tequenos', 'cachapa', 'pabellon'],
  bangladeshi: ['bangladeshi', 'bhuna', 'hilsa', 'shorshe'],
  british: ['british', 'pub', 'fish & chips', 'fish and chips', 'mushy peas', 'steak & ale pie', 'sunday roast', 'sticky toffee', 'yorkshire pudding', 'bangers', 'mash', 'shortcrust', 'gravy', 'battered cod'],
  chinese: ['chinese', 'dim sum', 'kung pao', 'szechuan', 'sichuan', 'chow mein', 'wonton', 'bao', 'sweet and sour', 'mapo tofu', 'bok choy', 'fried rice', 'stir-fry'],
  filipino: ['filipino', 'adobo', 'sinigang', 'lumpia', 'sisig', 'ube'],
  french: [
    'french',
    'bouchon',
    'bistro',
    'soupe a l oignon',
    'gratinee',
    'oeufs en meurette',
    'quenelle',
    'brochet',
    'nantua',
    'andouillette',
    'frites',
    'tarte aux pralines',
    'confit',
    'ratatouille',
    'coq au vin',
    'creme brulee',
    'croissant',
    'bouillabaisse',
    'formule midi',
  ],
  german: [
    'german',
    'speisekarte',
    'mittagstisch',
    'hauptgerichte',
    'nachspeisen',
    'schweinebraten',
    'knodel',
    'kasespatzle',
    'spatzle',
    'rostzwiebeln',
    'wiener schnitzel',
    'kalb',
    'rinderroulade',
    'rotkohl',
    'kaiserschmarrn',
    'bratwurst',
    'currywurst',
    'sauerkraut',
    'brezel',
    'strudel',
  ],
  greek: ['greek', 'tzatziki', 'souvlaki', 'gyro', 'moussaka', 'spanakopita', 'feta', 'halloumi', 'baklava', 'dolmades'],
  indian: ['indian', 'tikka masala', 'butter chicken', 'biryani', 'naan', 'samosa', 'vindaloo', 'paneer', 'dal', 'korma', 'tandoori', 'chutney', 'dosa'],
  indonesian: ['indonesian', 'nasi goreng', 'rendang', 'satay', 'sambal', 'gado gado'],
  italian: [
    'italian',
    'napoletana',
    'margherita',
    'marinara',
    'diavola',
    'salsiccia',
    'friarielli',
    'quattro formaggi',
    'pomodoro',
    'fior di latte',
    'basilico',
    'parmigiano',
    'provola',
    'ravioli',
    'tortellini',
    'gnocchi',
    'risotto',
    'tiramisu',
    'affogato',
    'gelato',
    'pesto',
    'carbonara',
    'bolognese',
    'bruschetta',
    'antipasti',
    'tartufo',
  ],
  japanese: ['japanese', 'sushi', 'sashimi', 'ramen', 'udon', 'tempura', 'teriyaki', 'gyoza', 'miso', 'matcha', 'katsu', 'tonkotsu', 'yakitori', 'edamame'],
  korean: ['korean', 'kimchi', 'bibimbap', 'bulgogi', 'gochujang', 'tteokbokki', 'japchae', 'korean fried chicken'],
  malaysian: ['malaysian', 'laksa', 'nasi lemak', 'char kway teow', 'roti canai'],
  'middle-eastern': ['middle eastern', 'hummus', 'falafel', 'shawarma', 'tahini', 'zaatar', 'kataifi', 'pistachio', 'dubai chocolate', 'labneh', 'babaganoush', 'mezze', 'shakshuka'],
  nepalese: ['nepalese', 'momo', 'dal bhat', 'thukpa'],
  pakistani: ['pakistani', 'nihari', 'karahi', 'haleem', 'seekh'],
  polish: ['polish', 'pierogi', 'kielbasa', 'bigos', 'zurek'],
  portuguese: ['portuguese', 'pastel de nata', 'bacalhau', 'francesinha', 'piri piri'],
  russian: ['russian', 'borscht', 'pelmeni', 'blini', 'stroganoff'],
  scandinavian: ['scandinavian', 'smorrebrod', 'gravlax', 'fika', 'kottbullar', 'nordic'],
  singaporean: ['singaporean', 'hainanese chicken', 'chilli crab', 'kaya'],
  spanish: [
    'spanish',
    'tapas',
    'raciones',
    'patatas bravas',
    'croquetas',
    'jamon',
    'tortilla espanola',
    'pulpo a la gallega',
    'calamares a la romana',
    'paella',
    'gazpacho',
    'gazpacho andaluz',
    'andaluz',
    'primeros',
    'churros',
    'manchego',
    'chorizo',
    'albondigas',
    'menu del dia',
  ],
  'sri-lankan': ['sri lankan', 'kottu', 'hoppers', 'pol sambol'],
  thai: ['thai', 'pad thai', 'tom yum', 'green curry', 'red curry', 'massaman', 'som tum', 'basil stir-fry'],
  vietnamese: ['vietnamese', 'pho', 'banh mi', 'bun cha', 'vermicelli', 'nuoc cham', 'spring roll'],

  // DIETARY
  'dairy-free': ['dairy-free', 'dairy free', 'df', 'oat milk', 'almond milk', 'soy milk', 'coconut milk', 'sans lactose'],
  'glp-1-friendly': ['glp-1', 'glp1', 'portion-controlled', 'high protein low carb', 'mini bowl'],
  'gluten-free': ['gluten-free', 'gluten free', '(gf)', 'gf', 'sin gluten', 'sans gluten', 'glutenfrei', 'celiac'],
  'gut-health': ['probiotic', 'prebiotic', 'fermented', 'kefir', 'kimchi', 'kombucha', 'sauerkraut', 'gut health'],
  halal: ['halal', 'zabiha'],
  'high-fibre': ['high fibre', 'high fiber', 'lentils', 'chickpeas', 'quinoa', 'oats', 'whole grain'],
  'high-protein': ['high protein', 'protein bowl', 'double protein', '40g protein', '35g protein'],
  kosher: ['kosher', 'parve', 'glatt'],
  'low-alcohol': ['low alcohol', 'low-abv', '0.5%', '0.0%', 'zero-proof', 'alcohol-free', 'non-alcoholic', 'alkoholfrei', 'sin alcohol', 'mocktail', 'virgin'],
  'plant-based': ['plant-based', 'plant based', 'beyond meat', 'impossible', 'oat milk', 'tofu', 'tempeh', 'seitan', 'vegan'],
  vegan: ['vegan', '(vg)', 'vg', '100% plant', 'vegano', 'vegetalien'],
  vegetarian: ['vegetarian', '(v)', 'veggie', 'halloumi', 'paneer', 'vegetarisch', 'vegetarien', 'vegetariano', 'margherita', 'quattro formaggi', 'kasespatzle'],

  // DISHES
  'breads-flatbreads': ['bread', 'flatbread', 'focaccia', 'naan', 'pita', 'garlic bread', 'bruschetta', 'baguette', 'sourdough', 'brioche'],
  'breakfast-brunch': ['breakfast', 'brunch', 'frühstück', 'petit dejeuner', 'desayuno', 'morning'],
  'breakfast-bakery': ['croissant', 'danish', 'muffin', 'scone', 'cinnamon roll', 'pain au chocolat', 'brioche bun'],
  'breakfast-bowl': ['acai bowl', 'yogurt parfait', 'granola bowl', 'oatmeal', 'porridge', 'chia pudding'],
  'breakfast-starch': ['pancake', 'waffle', 'french toast', 'hash brown', 'crepe'],
  'charcuterie-board': ['charcuterie', 'cured meats', 'salumi', 'antipasto board', 'prosciutto', 'salami'],
  'cheese-dishes-plates': ['cheese board', 'cheese plate', 'fondue', 'raclette', 'baked brie', 'burrata', 'camembert', 'halloumi'],
  'chicken-poultry-dishes': ['chicken', 'poultry', 'duck', 'turkey', 'pollo', 'poulet', 'hähnchen', 'schnitzel chicken'],
  'fried-chicken': ['fried chicken', 'karaage', 'chicken tenders', 'popcorn chicken', 'katsu chicken', 'crispy chicken'],
  wings: ['wings', 'chicken wings', 'buffalo wings', 'hot wings'],
  'bone-in-wings': ['bone-in wings', 'bone in wings', 'traditional wings', 'buffalo wings', 'bone-in chicken wings'],
  'boneless-wings': ['boneless wings', 'boneless chicken wings'],
  curries: ['curry', 'tikka masala', 'korma', 'vindaloo', 'rendang', 'massaman', 'green curry', 'red curry', 'butter chicken', 'madras'],
  desserts: ['dessert', 'desserts', 'pudding', 'puddings', 'nachspeisen', 'dolci', 'postres', 'sweet', 'dubai chocolate', 'chocolate bar'],
  'brownie-bar': ['brownie', 'blondie', 'chocolate bar', 'dubai chocolate', 'millionaire shortbread', 'flapjack'],
  cake: ['cake', 'cheesecake', 'tiramisu', 'sponge', 'gateau', 'torte', 'sachertorte', 'kaiserschmarrn', 'sticky toffee'],
  cookie: ['cookie', 'biscuit', 'macaron', 'biscotti', 'shortbread'],
  cupcakes: ['cupcake', 'cupcakes', 'fairy cake'],
  doughnuts: ['doughnut', 'donut', 'beignet', 'churros', 'berliner'],
  'ice-cream-frozen-desserts': ['ice cream', 'gelato', 'sorbet', 'sundae', 'affogato', 'parfait', 'frozen yogurt', 'semifreddo'],
  'mousse-pudding-flan': ['mousse', 'pudding', 'flan', 'panna cotta', 'creme brulee', 'custard', 'sticky toffee', 'tiramisu'],
  pie: ['apple pie', 'pecan pie', 'pumpkin pie', 'lemon meringue pie', 'key lime pie', 'cherry pie', 'banoffee pie', 'pie'],
  tart: ['tart', 'tarte', 'tarte aux pralines', 'tarte tatin', 'lemon tart', 'fruit tart', 'pastel de nata'],
  'dips-spreads': ['dip', 'hummus', 'guacamole', 'tzatziki', 'baba ganoush', 'aioli', 'salsa', 'tapenade', 'queso'],
  dumplings: ['dumpling', 'dumplings', 'gyoza', 'momo', 'pierogi', 'dim sum', 'wonton', 'knodel', 'knoedel', 'quenelle'],
  'egg-dishes': ['egg', 'eggs', 'omelette', 'frittata', 'tortilla espanola', 'oeufs en meurette', 'shakshuka', 'benedict', 'poached egg', 'scrambled'],
  'grain-bowls-dishes': ['grain bowl', 'buddha bowl', 'quinoa bowl', 'farro bowl', 'poke bowl', 'harvest bowl'],
  gratins: ['gratin', 'gratinee', 'dauphinois', 'au gratin'],
  handhelds: ['sandwich', 'burger', 'wrap', 'taco', 'burrito', 'panini', 'sub', 'hoagie'],
  burger: ['burger', 'cheeseburger', 'smashburger', 'halloumi burger', 'veggie burger', 'brioche bun'],
  burrito: ['burrito', 'chimichanga'],
  'cold-sandwich': ['cold sandwich', 'club sandwich', 'blt', 'egg salad sandwich', 'turkey sandwich', 'smorrebrod'],
  'hot-dog': ['hot dog', 'frankfurter', 'chili dog', 'corn dog'],
  'hot-sandwich': ['hot sandwich', 'panini', 'grilled cheese', 'reuben', 'philly cheesesteak', 'banh mi', 'croque monsieur', 'cubano', 'melt'],
  kebab: ['kebab', 'doner', 'shawarma', 'gyro', 'souvlaki', 'shish'],
  quesadilla: ['quesadilla'],
  taco: ['taco', 'tacos', 'birria', 'al pastor'],
  wrap: ['wrap', 'shawarma wrap', 'caesar wrap', 'falafel wrap'],
  'meat-dishes': ['meat', 'beef', 'pork', 'lamb', 'veal', 'kalb', 'schwein', 'rind', 'carnes', 'viandes'],
  barbecue: ['barbecue', 'bbq', 'brisket', 'pulled pork', 'ribs', 'smoked ribs', 'burnt ends'],
  'beef-dishes': ['beef', 'rinderroulade', 'roast beef', 'steak & ale pie', 'bolognese', 'boeuf', 'veal', 'kalb', 'wiener schnitzel', 'short rib'],
  'mixed-grill': ['mixed grill', 'parrillada', 'grill platter', 'combo grill'],
  'pork-dishes': ['pork', 'schweinebraten', 'jamon', 'croquetas de jamon', 'ham', 'bacon', 'carnitas', 'pork belly', 'schnitzel', 'andouillette'],
  'roast-dinner-carvery': ['sunday roast', 'roast dinner', 'carvery', 'roast beef', 'roast chicken', 'schweinebraten', 'rotkohl'],
  sausages: ['sausage', 'sausages', 'salsiccia', 'bratwurst', 'chorizo', 'andouillette', 'kielbasa', 'bangers', 'merguez', 'salame'],
  steak: ['steak', 'ribeye', 'sirloin', 'filet mignon', 'entrecote', 'bavette', 'chateaubriand', 'flank steak'],
  'stir-fry': ['stir-fry', 'stir fry', 'wok', 'tofu stir-fry', 'teriyaki stir-fry', 'chow mein', 'lo mein'],
  'surf-turf': ['surf & turf', 'surf and turf', 'steak and lobster', 'steak and prawn'],
  mezze: ['mezze', 'meze', 'hummus platter', 'falafel platter'],
  nachos: ['nachos', 'loaded nachos', 'totchos'],
  'noodle-dishes': ['noodle', 'noodles', 'ramen', 'udon', 'pad thai', 'pho', 'kasespatzle', 'spatzle', 'lo mein', 'vermicelli'],
  pasta: ['pasta', 'spaghetti', 'penne', 'tagliatelle', 'fettuccine', 'lasagna', 'rigatoni', 'gnocchi', 'carbonara', 'mac and cheese'],
  'filled-pasta': ['ravioli', 'tortellini', 'agnolotti', 'cappelletti', 'cannelloni', 'stuffed shells', 'mezzaluna', 'filled pasta'],
  pizza: ['pizza', 'margherita', 'marinara', 'diavola', 'quattro formaggi', 'napoletana', 'pepperoni', 'forno a legna', 'salsiccia e friarielli', 'calzone'],
  platters: ['platter', 'sharing board', 'racion', 'combo platter'],
  'rice-dishes': ['rice', 'risotto', 'paella', 'biryani', 'fried rice', 'pilaf', 'jollof', 'bibimbap'],
  salads: ['salad', 'salade', 'insalata', 'ensalada', 'salat'],
  'deli-salad': ['potato salad', 'coleslaw', 'pasta salad', 'egg salad', 'tuna salad', 'waldorf'],
  'green-salad': ['green salad', 'caesar salad', 'caesar', 'garden salad', 'insalata mista', 'arugula salad', 'greek salad', 'cobb salad', 'romaine', 'mesclun'],
  'savoury-bakes-casseroles': ['steak & ale pie', 'meat pie', 'shepherds pie', 'cottage pie', 'pot pie', 'casserole', 'quiche', 'shortcrust', 'moussaka', 'lasagna', 'bake'],
  'savoury-pancakes': ['galette', 'okonomiyaki', 'scallion pancake', 'dosa', 'blini', 'potato pancake', 'latke', 'savoury crepe'],
  'seafood-dishes': ['seafood', 'mariscos', 'fruits de mer', 'pesce', 'pescado'],
  'fish-dish': ['fish', 'cod', 'salmon', 'tuna', 'halibut', 'trout', 'brochet', 'pike', 'quenelle de brochet', 'fish & chips', 'sea bass', 'bacalhau'],
  'shellfish-dish': ['shellfish', 'pulpo', 'octopus', 'calamares', 'squid', 'shrimp', 'prawn', 'lobster', 'crab', 'mussels', 'clams', 'oysters', 'scallops'],
  'side-condiments-sauces': ['tartare', 'gravy', 'aioli', 'mayo', 'ketchup', 'chimichurri', 'sauce nantua', 'chutney', 'hollandaise'],
  sides: ['side', 'sides', 'beilage', 'accompagnement', 'contorni'],
  'fried-non-potato-sides': ['onion rings', 'croquetas', 'calamares a la romana', 'mozzarella sticks', 'tempura veg', 'fried pickles', 'falafel'],
  'fried-potato-sides': ['french fries', 'fries', 'frites', 'patatas bravas', 'chips', 'pommes', 'wedges', 'tater tots', 'hash browns'],
  'grain-starch-sides': ['knodel', 'dumpling side', 'rice side', 'couscous', 'polenta', 'garlic bread side', 'naan side', 'bread roll'],
  'non-fried-potato-sides': ['mash', 'mashed potato', 'baked potato', 'roast potatoes', 'boiled potatoes', 'jacket potato', 'dauphinois'],
  'vegetable-sides': ['mushy peas', 'rotkohl', 'red cabbage', 'broccoli', 'spinach', 'friarielli', 'asparagus', 'roasted vegetables', 'coleslaw', 'side salad'],
  snacks: ['potato crisps', 'crisps', 'chips', 'pretzel', 'olives', 'peanuts', 'popcorn', 'bar snack', 'crackers'],
  soups: ['soup', 'soupe', 'suppe', 'sopa', 'zuppa', 'broth', 'bisque', 'chowder'],
  'cold-soup': ['gazpacho', 'salmorejo', 'vichyssoise', 'cold soup', 'chilled soup', 'ajo blanco'],
  'hot-soup': ['soupe a l oignon', 'onion soup', 'french onion', 'tomato soup', 'minestrone', 'clam chowder', 'ramen broth', 'pho', 'hot soup', 'bisque'],
  stews: ['stew', 'goulash', 'ragout', 'cassoulet', 'tagine', 'chili', 'bourguignon', 'rinderroulade'],
  'stuffed-vegetables': ['stuffed pepper', 'stuffed mushroom', 'dolma', 'stuffed zucchini', 'stuffed eggplant'],
  'sushi-sashimi': ['sushi', 'sashimi', 'nigiri', 'maki', 'uramaki', 'hand roll', 'chirashi'],
  'tapas-small-plates': ['tapas', 'raciones', 'small plates', 'patatas bravas', 'croquetas', 'tortilla espanola', 'pulpo a la gallega', 'calamares', 'pintxos', 'cicchetti', 'antipasti'],
  'vegetable-dishes': ['vegetable', 'veggie', 'roasted cauliflower', 'ratatouille', 'eggplant parmesan', 'stuffed squash', 'broccoli', 'tofu & broccoli'],

  // FLAVORS
  floral: ['floral', 'lavender', 'rosewater', 'elderflower', 'hibiscus', 'jasmine', 'chamomile', 'orange blossom', 'botanical'],
  smoky: ['smoky', 'smoked', 'charred', 'wood-fired', 'forno a legna', 'chipotle', 'mezcal', 'bbq', 'hickory'],
  sour: ['sour', 'tangy', 'citrus', 'lemon', 'lime', 'yuzu', 'tamarind', 'vinegar', 'pickled', 'passionfruit', 'tart'],
  spicy: ['spicy', 'piccante', 'diavola', 'buffalo', 'jalapeno', 'chili', 'chilli', 'habanero', 'sriracha', 'bravas', 'sichuan', 'hot sauce', 'peri peri', 'salame piccante'],
  swicy: ['swicy', 'hot honey', 'sweet chili', 'mango habanero', 'spicy maple', 'sweet and spicy'],
  tropical: ['tropical', 'mango', 'pineapple', 'passionfruit', 'coconut', 'guava', 'papaya', 'lychee'],
  umami: ['umami', 'truffle', 'tartufo', 'miso', 'parmigiano', 'parmesan', 'soy sauce', 'mushroom', 'anchovy', 'dashi', 'aged cheese', 'worcestershire', 'clamato'],

  // INGREDIENTS
  cheese: ['cheese', 'kase', 'kasespatzle', 'fior di latte', 'mozzarella', 'parmigiano', 'provola', 'gorgonzola', 'halloumi', 'cheddar', 'brie', 'feta', 'goat cheese', 'gratinee', 'formaggi'],
  dairy: ['dairy', 'milk', 'cream', 'butter', 'custard', 'ice cream', 'gelato', 'yogurt', 'creme', 'milch'],
  fruit: ['fruit', 'apple', 'berry', 'lemon', 'lime', 'orange', 'mango', 'passionfruit', 'peach', 'banana', 'toffee date', 'raisin'],
  grains: ['grain', 'wheat', 'barley', 'quinoa', 'oats', 'oat', 'rice', 'flour', 'pasta', 'bread', 'pastry', 'kataifi', 'shortcrust', 'brioche'],
  'herbs-spices': ['basil', 'basilico', 'oregano', 'origano', 'garlic', 'aglio', 'rosemary', 'thyme', 'mint', 'cilantro', 'coriander', 'paprika', 'cinnamon', 'ginger', 'parsley', 'pepper'],
  'nuts-seeds': ['pistachio', 'pralines', 'almond', 'walnut', 'hazelnut', 'peanut', 'cashew', 'pecan', 'sesame', 'pine nut', 'seeds'],
  'plant-proteins': ['tofu', 'tempeh', 'seitan', 'lentil', 'chickpea', 'edamame', 'plant-based', 'beyond', 'impossible'],
  'plant-based-cheese': ['cashew cheese', 'dairy-free cheese', 'vegan mozzarella', 'plant-based cheese'],
  'plant-based-meat': ['beyond burger', 'impossible burger', 'plant-based meat', 'plant mince', 'meatless sausage'],
  'plant-based-seafood': ['plant-based seafood', 'banana blossom fish', 'faux tuna', 'faux shrimp'],
  tofu: ['tofu', 'silken tofu', 'crispy tofu', 'mapo tofu'],
  vegetables: ['vegetable', 'vegetables', 'onion', 'zwiebeln', 'tomato', 'pomodoro', 'potato', 'patatas', 'cabbage', 'rotkohl', 'peas', 'broccoli', 'friarielli', 'lettuce', 'spinach', 'pepper', 'mushroom'],

  // MENU FORMAT
  buffet: ['buffet', 'all you can eat', 'ayce', 'salad bar', 'carvery buffet'],
  'catering-family-style': ['catering', 'family style', 'for the table', 'sharing platter', 'serves 4', 'racion', 'for two'],
  'grab-go': ['grab & go', 'grab and go', 'takeaway', 'to-go', 'boxed lunch', 'express'],
  'kids-items': ['kids', 'children', 'junior', 'little ones', 'kinder', 'enfants', 'ninos'],
  'prefixe-set-menus': ['formule midi', 'menu del dia', 'prix fixe', 'prefixe', 'set menu', 'mittagstisch', '2 for £20', 'tasting menu', 'course menu', 'combo'],
};
