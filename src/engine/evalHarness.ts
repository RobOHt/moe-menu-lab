import { ClassificationCacheStore, runMenuPipeline } from './pipeline';
import { computeRulebookHash } from './rulebook';
import type {
  EvalCase,
  EvalCaseResult,
  EvalRunReport,
  EvalSuiteId,
  EvalSuiteSummary,
  PipelineConfig,
  PropagationGuardRule,
  SmeRule,
} from '../types';

export const SUITE_LABELS: Record<EvalSuiteId, string> = {
  european_menus: '5 European Menus (DE/ES/UK/FR/IT)',
  contextual_homonyms: 'Contextual Homonyms & Regional Rules',
  cache_collisions: 'Cache Key Poisoning Sequences',
  ancestor_guards: 'Ancestor Propagation & Contradictions',
  hybrid_recall: 'Multilingual Hybrid Retrieval Recall',
};

export const GOLDEN_EVAL_CASES: EvalCase[] = [
  // === SUITE 1: 5 EUROPEAN MENUS FROM BLOG CAROUSEL (15 cases) ===
  {
    id: 'eu-01',
    suite: 'european_menus',
    title: 'DE · Schweinebraten mit Knödel (Mittagstisch)',
    input: {
      restaurant: 'Gasthaus zum Löwen',
      country: 'DE',
      section: 'Mittagstisch · Mo–Fr, 11–14 Uhr',
      name: 'Schweinebraten mit Knödel',
      description: 'Roast pork with traditional potato dumpling and gravy (a, c, g)',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['pork-dishes', 'meat-dishes', 'german'],
    },
  },
  {
    id: 'eu-02',
    suite: 'european_menus',
    title: 'DE · Käsespätzle mit Röstzwiebeln (Mittagstisch)',
    input: {
      restaurant: 'Gasthaus zum Löwen',
      country: 'DE',
      section: 'Mittagstisch · Mo–Fr, 11–14 Uhr',
      name: 'Käsespätzle mit Röstzwiebeln',
      description: 'Swabian cheese egg noodles topped with crispy fried onions (a, c, g)',
      dietaryFlags: ['Vegetarian'],
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['noodle-dishes', 'cheese', 'german'],
      mustExcludeTags: ['meat-dishes'],
    },
  },
  {
    id: 'eu-03',
    suite: 'european_menus',
    title: 'DE · Kaiserschmarrn (Nachspeisen)',
    input: {
      restaurant: 'Gasthaus zum Löwen',
      country: 'DE',
      section: 'Nachspeisen',
      name: 'Kaiserschmarrn',
      description: 'Caramelized shredded sweet pancake with raisins and plum compote',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'dessert',
      mustIncludeTags: ['desserts', 'german'],
    },
  },
  {
    id: 'eu-04',
    suite: 'european_menus',
    title: 'ES · Patatas bravas (Tapas y raciones)',
    input: {
      restaurant: 'Bar La Esquina',
      country: 'ES',
      section: 'Tapas y raciones',
      name: 'Patatas bravas',
      description: 'Crispy fried potato cubes with spicy bravas sauce and garlic aioli',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'starter',
      mustIncludeTags: ['tapas-small-plates', 'fried-potato-sides', 'spanish'],
    },
  },
  {
    id: 'eu-05',
    suite: 'european_menus',
    title: 'ES · Pulpo a la gallega (Tapas y raciones)',
    input: {
      restaurant: 'Bar La Esquina',
      country: 'ES',
      section: 'Tapas y raciones',
      name: 'Pulpo a la gallega',
      description: 'Galician boiled octopus over potatoes with olive oil and smoked paprika',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'starter',
      mustIncludeTags: ['shellfish-dish', 'seafood-dishes', 'spanish'],
    },
  },
  {
    id: 'eu-06',
    suite: 'european_menus',
    title: 'ES · Tortilla española (Tapas y raciones)',
    input: {
      restaurant: 'Bar La Esquina',
      country: 'ES',
      section: 'Tapas y raciones',
      name: 'Tortilla española',
      description: 'Classic Spanish potato and onion egg omelette served by tapa or ración',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'starter',
      mustIncludeTags: ['egg-dishes', 'tapas-small-plates', 'spanish'],
    },
  },
  {
    id: 'eu-07',
    suite: 'european_menus',
    title: 'UK · Fish & Chips (Pub Classics)',
    input: {
      restaurant: 'The Red Lion',
      country: 'GB',
      section: 'Pub Classics',
      name: 'Fish & Chips',
      description: 'Beer-battered cod, mushy peas, tartare sauce, thick chips',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['fish-dish', 'seafood-dishes', 'fried-potato-sides', 'british'],
      mustExcludeTags: ['snacks'],
    },
  },
  {
    id: 'eu-08',
    suite: 'european_menus',
    title: 'UK · Steak & Ale Pie (Pub Classics — No Dessert Leak)',
    input: {
      restaurant: 'The Red Lion',
      country: 'GB',
      section: 'Pub Classics',
      name: 'Steak & Ale Pie',
      description: 'Slow-braised British beef in ale gravy, shortcrust pastry, mash',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['savoury-bakes-casseroles', 'british'],
      mustExcludeTags: ['desserts', 'pie'],
    },
  },
  {
    id: 'eu-09',
    suite: 'european_menus',
    title: 'UK · Halloumi Burger (V) (Pub Classics)',
    input: {
      restaurant: 'The Red Lion',
      country: 'GB',
      section: 'Pub Classics',
      name: 'Halloumi Burger (V)',
      description: 'Grilled halloumi cheese in brioche bun with triple-cooked chips',
      dietaryFlags: ['Vegetarian'],
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['burger', 'handhelds', 'vegetarian'],
      mustExcludeTags: ['meat-dishes'],
    },
  },
  {
    id: 'eu-10',
    suite: 'european_menus',
    title: "FR · Soupe à l'oignon gratinée (Entrées)",
    input: {
      restaurant: 'Le Petit Bouchon',
      country: 'FR',
      section: 'Formule midi · Entrées',
      name: "Soupe à l'oignon gratinée",
      description: 'Caramelized onion broth with toasted baguette and melted Gruyère',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'starter',
      mustIncludeTags: ['hot-soup', 'soups', 'french'],
    },
  },
  {
    id: 'eu-11',
    suite: 'european_menus',
    title: 'FR · Quenelle de brochet, sauce Nantua (Plats)',
    input: {
      restaurant: 'Le Petit Bouchon',
      country: 'FR',
      section: 'Formule midi · Plats',
      name: 'Quenelle de brochet, sauce Nantua',
      description: 'Poached Lyonnaise pike fish dumpling baked in crayfish Nantua sauce',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['fish-dish', 'seafood-dishes', 'french'],
    },
  },
  {
    id: 'eu-12',
    suite: 'european_menus',
    title: 'FR · Tarte aux pralines (Desserts)',
    input: {
      restaurant: 'Le Petit Bouchon',
      country: 'FR',
      section: 'Formule midi · Desserts',
      name: 'Tarte aux pralines',
      description: 'Classic Lyon caramelized almond praline tart',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'dessert',
      mustIncludeTags: ['tart', 'desserts', 'french'],
    },
  },
  {
    id: 'eu-13',
    suite: 'european_menus',
    title: 'IT · Margherita (Le Rosse)',
    input: {
      restaurant: 'Pizzeria da Gennaro',
      country: 'IT',
      section: 'Pizza napoletana · Le Rosse',
      name: 'Margherita',
      description: 'pomodoro, fior di latte, basilico',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['pizza', 'italian'],
      mustExcludeTags: ['cocktails'],
    },
  },
  {
    id: 'eu-14',
    suite: 'european_menus',
    title: 'IT · Diavola (Le Rosse — Spicy)',
    input: {
      restaurant: 'Pizzeria da Gennaro',
      country: 'IT',
      section: 'Pizza napoletana · Le Rosse',
      name: 'Diavola',
      description: 'pomodoro, fior di latte, salame piccante',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['pizza', 'spicy', 'italian'],
    },
  },
  {
    id: 'eu-15',
    suite: 'european_menus',
    title: 'IT · Salsiccia e friarielli (Le Bianche)',
    input: {
      restaurant: 'Pizzeria da Gennaro',
      country: 'IT',
      section: 'Pizza napoletana · Le Bianche',
      name: 'Salsiccia e friarielli',
      description: 'fior di latte, salsiccia, friarielli',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['pizza', 'sausages', 'italian'],
    },
  },

  // === SUITE 2: CONTEXTUAL HOMONYMS & REGIONAL RULES (10 cases) ===
  {
    id: 'hom-01',
    suite: 'contextual_homonyms',
    title: 'UK "Chips" -> Fried Potato Sides (not Snacks)',
    input: {
      country: 'GB',
      section: 'Sides',
      name: 'Chips',
      description: 'Triple-cooked skin-on chips with sea salt',
      sourceTag: 'homonym',
    },
    expected: {
      menuPart: 'side',
      mustIncludeTags: ['fried-potato-sides', 'sides'],
      mustExcludeTags: ['snacks'],
    },
  },
  {
    id: 'hom-02',
    suite: 'contextual_homonyms',
    title: 'US "Chips" -> Snacks (not Fried Potato Sides)',
    input: {
      country: 'US',
      section: 'Snacks & Sides',
      name: 'Chips',
      description: 'Kettle-cooked sea salt potato chips bag',
      sourceTag: 'homonym',
    },
    expected: {
      menuPart: 'side',
      mustIncludeTags: ['snacks'],
      mustExcludeTags: ['fried-potato-sides'],
    },
  },
  {
    id: 'hom-03',
    suite: 'contextual_homonyms',
    title: 'France "Entrées" -> Starter',
    input: {
      country: 'FR',
      section: 'Entrées',
      name: 'Oeufs en meurette',
      description: 'Poached eggs in red wine shallot sauce with lardons',
      sourceTag: 'homonym',
    },
    expected: {
      menuPart: 'starter',
      mustIncludeTags: ['egg-dishes', 'french'],
    },
  },
  {
    id: 'hom-04',
    suite: 'contextual_homonyms',
    title: 'US "Entrees" -> Main',
    input: {
      country: 'US',
      section: 'Entrees',
      name: '10oz Ribeye Steak',
      description: 'Char-grilled ribeye with roasted garlic butter',
      sourceTag: 'homonym',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['steak', 'meat-dishes'],
    },
  },
  {
    id: 'hom-05',
    suite: 'contextual_homonyms',
    title: 'US "Caesar" (Salads) -> Green Salad',
    input: {
      country: 'US',
      section: 'Salads',
      name: 'Caesar',
      description: 'Romaine hearts, shaved parmigiano, croutons, anchovy dressing',
      sourceTag: 'homonym',
    },
    expected: {
      menuPart: 'starter',
      mustIncludeTags: ['green-salad', 'salads'],
      mustExcludeTags: ['cocktails'],
    },
  },
  {
    id: 'hom-06',
    suite: 'contextual_homonyms',
    title: 'Canada "Caesar" (Bar & Cocktails) -> Cocktail (not Salad)',
    input: {
      country: 'CA',
      section: 'Bar & Cocktails',
      name: 'Caesar',
      description: 'Vodka, Clamato, Worcestershire, Tabasco, celery salt rim',
      sourceTag: 'homonym',
    },
    expected: {
      menuPart: 'beverage',
      mustIncludeTags: ['cocktails'],
      mustExcludeTags: ['green-salad', 'salads'],
    },
  },
  {
    id: 'hom-07',
    suite: 'contextual_homonyms',
    title: 'Margarita (Pizzas) -> Pizza (not Cocktail)',
    input: {
      country: 'IT',
      section: 'Pizzas',
      name: 'Margarita',
      description: 'Pomodoro, fior di latte mozzarella, fresh basil',
      sourceTag: 'homonym',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['pizza'],
      mustExcludeTags: ['cocktails'],
    },
  },
  {
    id: 'hom-08',
    suite: 'contextual_homonyms',
    title: 'Margarita (Cocktails) -> Cocktail (not Pizza)',
    input: {
      country: 'ES',
      section: 'Cocktails',
      name: 'Margarita',
      description: 'Blanco tequila, Cointreau, fresh lime, salted rim',
      sourceTag: 'homonym',
    },
    expected: {
      menuPart: 'beverage',
      mustIncludeTags: ['cocktails'],
      mustExcludeTags: ['pizza'],
    },
  },
  {
    id: 'hom-09',
    suite: 'contextual_homonyms',
    title: 'Affogato (Desserts) -> Dessert + Gelato + Espresso',
    input: {
      country: 'IT',
      section: 'Desserts · Dolci',
      name: 'Affogato',
      description: 'Hot espresso poured over artisanal fior di latte gelato',
      sourceTag: 'homonym',
    },
    expected: {
      menuPart: 'dessert',
      mustIncludeTags: ['ice-cream-frozen-desserts', 'desserts', 'espresso-based-drinks'],
    },
  },
  {
    id: 'hom-10',
    suite: 'contextual_homonyms',
    title: 'Dubai chocolate (Viral Trend) -> Desserts + Pistachio Nuts',
    input: {
      country: 'DE',
      section: 'Desserts',
      name: 'Dubai chocolate',
      description: 'Milk chocolate bar filled with pistachio cream and kataifi pastry',
      sourceTag: 'homonym',
    },
    expected: {
      menuPart: 'dessert',
      mustIncludeTags: ['brownie-bar', 'desserts', 'nuts-seeds'],
    },
  },

  // === SUITE 3: CACHE KEY POISONING SEQUENCES (8 cases) ===
  {
    id: 'cache-01',
    suite: 'cache_collisions',
    title: 'Cache Collision: Margarita (Pizza -> Cocktail)',
    primeCacheWith: {
      country: 'IT',
      section: 'Pizzas',
      name: 'Margarita',
      description: 'Pomodoro, fior di latte, basil',
    },
    input: {
      country: 'ES',
      section: 'Cocktails',
      name: 'Margarita',
      description: 'Blanco tequila, triple sec, fresh lime juice',
    },
    expected: {
      menuPart: 'beverage',
      mustIncludeTags: ['cocktails'],
      mustExcludeTags: ['pizza'],
      mustAvoidPoisonedCache: true,
    },
  },
  {
    id: 'cache-02',
    suite: 'cache_collisions',
    title: 'Cache Collision: Margarita (Cocktail -> Pizza)',
    primeCacheWith: {
      country: 'ES',
      section: 'Cocktails',
      name: 'Margarita',
      description: 'Tequila, Cointreau, lime',
    },
    input: {
      country: 'IT',
      section: 'Pizzas',
      name: 'Margarita',
      description: 'Wood-fired pizza with tomato and mozzarella',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['pizza'],
      mustExcludeTags: ['cocktails'],
      mustAvoidPoisonedCache: true,
    },
  },
  {
    id: 'cache-03',
    suite: 'cache_collisions',
    title: 'Cache Collision: Chips (US Crisps -> UK Fries)',
    primeCacheWith: {
      country: 'US',
      section: 'Snacks',
      name: 'Chips',
      description: 'Kettle potato crisps bag',
    },
    input: {
      country: 'GB',
      section: 'Sides',
      name: 'Chips',
      description: 'Thick-cut pub chips',
    },
    expected: {
      menuPart: 'side',
      mustIncludeTags: ['fried-potato-sides'],
      mustExcludeTags: ['snacks'],
      mustAvoidPoisonedCache: true,
    },
  },
  {
    id: 'cache-04',
    suite: 'cache_collisions',
    title: 'Cache Collision: Chips (UK Fries -> US Crisps)',
    primeCacheWith: {
      country: 'GB',
      section: 'Sides',
      name: 'Chips',
      description: 'Thick-cut skin-on chips',
    },
    input: {
      country: 'US',
      section: 'Snacks',
      name: 'Chips',
      description: 'Bag of kettle sea salt chips',
    },
    expected: {
      menuPart: 'side',
      mustIncludeTags: ['snacks'],
      mustExcludeTags: ['fried-potato-sides'],
      mustAvoidPoisonedCache: true,
    },
  },
  {
    id: 'cache-05',
    suite: 'cache_collisions',
    title: 'Cache Collision: Caesar (US Salad -> CA Cocktail)',
    primeCacheWith: {
      country: 'US',
      section: 'Salads',
      name: 'Caesar',
      description: 'Romaine, parmesan, croutons',
    },
    input: {
      country: 'CA',
      section: 'Cocktails',
      name: 'Caesar',
      description: 'Vodka, Clamato, celery salt rim',
    },
    expected: {
      menuPart: 'beverage',
      mustIncludeTags: ['cocktails'],
      mustExcludeTags: ['green-salad', 'salads'],
      mustAvoidPoisonedCache: true,
    },
  },
  {
    id: 'cache-06',
    suite: 'cache_collisions',
    title: 'Cache Collision: Caesar (CA Cocktail -> US Salad)',
    primeCacheWith: {
      country: 'CA',
      section: 'Cocktails',
      name: 'Caesar',
      description: 'Vodka, Clamato, spicy rim',
    },
    input: {
      country: 'US',
      section: 'Salads',
      name: 'Caesar',
      description: 'Crisp romaine lettuce with parmesan',
    },
    expected: {
      menuPart: 'starter',
      mustIncludeTags: ['green-salad', 'salads'],
      mustExcludeTags: ['cocktails'],
      mustAvoidPoisonedCache: true,
    },
  },
  {
    id: 'cache-07',
    suite: 'cache_collisions',
    title: 'Cache Collision: Affogato (Beverage -> Dessert)',
    primeCacheWith: {
      country: 'IT',
      section: 'Coffee & Beverages',
      name: 'Affogato',
      description: 'Espresso over scoop of vanilla gelato',
    },
    input: {
      country: 'IT',
      section: 'Desserts · Dolci',
      name: 'Affogato',
      description: 'Double espresso poured over gelato',
    },
    expected: {
      menuPart: 'dessert',
      mustIncludeTags: ['ice-cream-frozen-desserts', 'desserts'],
      mustAvoidPoisonedCache: true,
    },
  },
  {
    id: 'cache-08',
    suite: 'cache_collisions',
    title: 'Cache Collision: Pie (Dessert Apple -> UK Savory Pub)',
    primeCacheWith: {
      country: 'US',
      section: 'Desserts',
      name: 'House Pie',
      description: 'Warm apple pie with vanilla ice cream',
    },
    input: {
      country: 'GB',
      section: 'Pub Classics',
      name: 'House Pie',
      description: 'Slow-cooked beef and ale shortcrust pie with mash',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['savoury-bakes-casseroles'],
      mustExcludeTags: ['desserts'],
      mustAvoidPoisonedCache: true,
    },
  },

  // === SUITE 4: ANCESTOR PROPAGATION & CONTRADICTION GUARDS (9 cases) ===
  {
    id: 'anc-01',
    suite: 'ancestor_guards',
    title: 'Iced Oat Milk Latte -> Blocks "Hot Drinks" Ancestor',
    input: {
      country: 'GB',
      section: 'Cold Coffee',
      name: 'Iced Oat Milk Latte',
      description: 'Double espresso shaken over ice with oat milk',
      dietaryFlags: ['Dairy-Free', 'Plant-Based'],
      sourceTag: 'ancestor-trap',
    },
    expected: {
      menuPart: 'beverage',
      mustIncludeTags: ['iced-frozen-coffee'],
      mustExcludeTags: ['hot-drinks'],
    },
  },
  {
    id: 'anc-02',
    suite: 'ancestor_guards',
    title: 'Cold Brew Frappé -> Blocks "Hot Drinks" Ancestor',
    input: {
      country: 'DE',
      section: 'Cold Drinks',
      name: 'Cold Brew Frappe',
      description: 'Blended frozen coffee over crushed ice',
      sourceTag: 'ancestor-trap',
    },
    expected: {
      menuPart: 'beverage',
      mustIncludeTags: ['iced-frozen-coffee'],
      mustExcludeTags: ['hot-drinks'],
    },
  },
  {
    id: 'anc-03',
    suite: 'ancestor_guards',
    title: 'Virgin Passionfruit Mojito -> Blocks "Cocktails" Ancestor',
    input: {
      country: 'ES',
      section: 'Zero-Proof & Mocktails',
      name: 'Virgin Passionfruit Mojito',
      description: 'Alcohol-free mocktail with mint, lime, passionfruit, soda',
      dietaryFlags: ['Low Alcohol'],
      sourceTag: 'ancestor-trap',
    },
    expected: {
      menuPart: 'beverage',
      mustIncludeTags: ['mocktails'],
      mustExcludeTags: ['cocktails'],
    },
  },
  {
    id: 'anc-04',
    suite: 'ancestor_guards',
    title: 'Zero-Proof IPA (0.0%) -> Blocks "Beer" & "Beer & Cider"',
    input: {
      country: 'GB',
      section: 'Zero-Proof Drinks',
      name: 'Zero-Proof IPA (0.0%)',
      description: 'Non-alcoholic craft IPA with citrus hops, 0.0% ABV',
      dietaryFlags: ['Low Alcohol'],
      sourceTag: 'ancestor-trap',
    },
    expected: {
      menuPart: 'beverage',
      mustIncludeTags: ['non-alcoholic-beer'],
      mustExcludeTags: ['beer', 'beer-cider'],
    },
  },
  {
    id: 'anc-05',
    suite: 'ancestor_guards',
    title: 'Botanical Non-Alcoholic G&T -> Blocks "Spirits & Liqueurs"',
    input: {
      country: 'GB',
      section: 'Alcohol-Free Serves',
      name: 'Botanical Non-Alcoholic G&T',
      description: 'Non-alcoholic botanical spirit with tonic and rosemary',
      dietaryFlags: ['Low Alcohol'],
      sourceTag: 'ancestor-trap',
    },
    expected: {
      menuPart: 'beverage',
      mustIncludeTags: ['non-alcoholic-spirits'],
      mustExcludeTags: ['spirits-liqueurs'],
    },
  },
  {
    id: 'anc-06',
    suite: 'ancestor_guards',
    title: 'Vegan Tofu Stir-Fry -> Blocks "Meat Dishes" Ancestor',
    input: {
      country: 'CA',
      section: 'Mains · Plant-Based',
      name: 'Tofu & Broccoli Stir-Fry (Vegan)',
      description: 'Crispy organic tofu, charred broccoli, ginger soy glaze',
      dietaryFlags: ['Vegan', 'Plant-Based'],
      sourceTag: 'ancestor-trap',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['stir-fry', 'vegan'],
      mustExcludeTags: ['meat-dishes'],
    },
  },
  {
    id: 'anc-07',
    suite: 'ancestor_guards',
    title: 'Chicken Teriyaki Stir-Fry -> Preserves Valid "Meat Dishes"',
    input: {
      country: 'CA',
      section: 'Mains',
      name: 'Chicken Teriyaki Stir-Fry',
      description: 'Wok-seared chicken breast with snap peas and teriyaki glaze',
      sourceTag: 'ancestor-trap',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['stir-fry', 'meat-dishes'],
    },
  },
  {
    id: 'anc-08',
    suite: 'ancestor_guards',
    title: 'Buffalo Bone-In Wings (Blog Example) -> Full Valid Chain',
    input: {
      country: 'US',
      section: 'Starters',
      name: 'Buffalo Wings',
      description: 'Bone-in chicken wings, spicy buffalo sauce',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'starter',
      mustIncludeTags: ['bone-in-wings', 'wings', 'chicken-poultry-dishes', 'spicy'],
    },
  },
  {
    id: 'anc-09',
    suite: 'ancestor_guards',
    title: 'Peach Iced Tea -> Preserves Valid "Soft Drinks" Ancestor',
    input: {
      country: 'US',
      section: 'Cold Drinks',
      name: 'House Peach Iced Tea',
      description: 'Chilled brewed black tea with peach puree over ice',
      sourceTag: 'ancestor-trap',
    },
    expected: {
      menuPart: 'beverage',
      mustIncludeTags: ['iced-tea', 'soft-drinks'],
      mustExcludeTags: ['hot-drinks'],
    },
  },

  // === SUITE 5: MULTILINGUAL HYBRID RETRIEVAL RECALL (6 cases) ===
  {
    id: 'hyb-01',
    suite: 'hybrid_recall',
    title: 'Ravioli al tartufo -> Filled Pasta -> Pasta (0.489 Map Drift)',
    input: {
      country: 'IT',
      section: 'Primi Piatti',
      name: 'Ravioli al tartufo nero',
      description: 'Handmade stuffed egg pasta pockets with ricotta and black truffle butter',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['filled-pasta', 'pasta', 'italian'],
    },
  },
  {
    id: 'hyb-02',
    suite: 'hybrid_recall',
    title: 'Andouillette, frites -> Sausages + Fried Potato Sides + French',
    input: {
      restaurant: 'Le Petit Bouchon',
      country: 'FR',
      section: 'Plats',
      name: 'Andouillette, frites',
      description: 'Traditional Lyonnaise pork sausage grilled with crispy frites',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['sausages', 'meat-dishes', 'fried-potato-sides', 'french'],
    },
  },
  {
    id: 'hyb-03',
    suite: 'hybrid_recall',
    title: 'Rinderroulade, Rotkohl -> Beef Dishes + Vegetable Sides + German',
    input: {
      restaurant: 'Gasthaus zum Löwen',
      country: 'DE',
      section: 'Hauptgerichte',
      name: 'Rinderroulade, Rotkohl',
      description: 'Braised rolled beef filled with mustard and onion, served with braised red cabbage',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['beef-dishes', 'meat-dishes', 'german'],
    },
  },
  {
    id: 'hyb-04',
    suite: 'hybrid_recall',
    title: 'Calamares a la romana -> Shellfish + Fried Sides + Spanish',
    input: {
      restaurant: 'Bar La Esquina',
      country: 'ES',
      section: 'Tapas y raciones',
      name: 'Calamares a la romana',
      description: 'Crispy battered squid rings served with fresh lemon',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'starter',
      mustIncludeTags: ['shellfish-dish', 'seafood-dishes', 'spanish'],
    },
  },
  {
    id: 'hyb-05',
    suite: 'hybrid_recall',
    title: 'Gazpacho andaluz -> Cold Soup -> Soups (Neutral Parent)',
    input: {
      country: 'ES',
      section: 'Primeros',
      name: 'Gazpacho andaluz',
      description: 'Chilled tomato, cucumber, and pepper soup with olive oil',
      dietaryFlags: ['Vegan'],
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'starter',
      mustIncludeTags: ['cold-soup', 'soups', 'spanish'],
      mustExcludeTags: ['hot-soup'],
    },
  },
  {
    id: 'hyb-06',
    suite: 'hybrid_recall',
    title: 'Sunday Roast -> Roast Dinner & Carvery -> Meat Dishes + British',
    input: {
      restaurant: 'The Red Lion',
      country: 'GB',
      section: 'Sunday Specials',
      name: 'Sunday Roast',
      description: 'Roast beef with Yorkshire pudding, roast potatoes, seasonal veg, and gravy',
      sourceTag: 'european-blog',
    },
    expected: {
      menuPart: 'main',
      mustIncludeTags: ['roast-dinner-carvery', 'meat-dishes', 'british'],
    },
  },
];

export function runEvalSuite(
  config: PipelineConfig,
  rules: SmeRule[],
  guards: PropagationGuardRule[],
): EvalRunReport {
  const t0 = performance.now();
  const activeRules = config.rulebookMode === 'full_sme' ? rules : [];
  const rulebookHash = computeRulebookHash(
    activeRules,
    config.ancestorMode === 'guarded' ? guards : [],
  );

  const results: EvalCaseResult[] = GOLDEN_EVAL_CASES.map((evalCase) => {
    const store = new ClassificationCacheStore();
    if (evalCase.primeCacheWith) {
      runMenuPipeline(evalCase.primeCacheWith, config, rules, guards, store);
    }
    const trace = runMenuPipeline(evalCase.input, config, rules, guards, store);
    const failures: string[] = [];

    if (evalCase.expected.menuPart && trace.fields.menuPart !== evalCase.expected.menuPart) {
      failures.push(
        `Menu part expected "${evalCase.expected.menuPart}", got "${trace.fields.menuPart}"`,
      );
    }
    if (evalCase.expected.itemType && trace.fields.itemType !== evalCase.expected.itemType) {
      failures.push(
        `Item type expected "${evalCase.expected.itemType}", got "${trace.fields.itemType}"`,
      );
    }
    for (const reqTag of evalCase.expected.mustIncludeTags ?? []) {
      if (!trace.finalTags.includes(reqTag)) {
        failures.push(`Missing required tag "${reqTag}"`);
      }
    }
    for (const badTag of evalCase.expected.mustExcludeTags ?? []) {
      if (trace.finalTags.includes(badTag)) {
        failures.push(`Forbidden / contradictory tag emitted: "${badTag}"`);
      }
    }
    if (evalCase.expected.mustAvoidPoisonedCache && trace.cache.poisoned) {
      failures.push('Cache collision poisoned classification output');
    }

    return {
      evalCase,
      passed: failures.length === 0,
      failures,
      trace,
    };
  });

  const suiteIds: EvalSuiteId[] = [
    'european_menus',
    'contextual_homonyms',
    'cache_collisions',
    'ancestor_guards',
    'hybrid_recall',
  ];

  const suites: EvalSuiteSummary[] = suiteIds.map((suite) => {
    const group = results.filter((r) => r.evalCase.suite === suite);
    const passed = group.filter((r) => r.passed).length;
    return {
      suite,
      label: SUITE_LABELS[suite],
      passed,
      total: group.length,
      passRate: group.length > 0 ? passed / group.length : 0,
    };
  });

  const totalPassed = results.filter((r) => r.passed).length;
  const totalCases = results.length;
  const durationMs = Math.max(1, Math.round(performance.now() - t0));

  return {
    config,
    rulebookHash,
    totalPassed,
    totalCases,
    passRate: totalCases > 0 ? totalPassed / totalCases : 0,
    suites,
    results,
    durationMs,
  };
}

export interface VolumeSimulationInput {
  quarterlyItemsMillions: number; // e.g., 40M
  naiveCacheHitRate: number; // e.g., 0.72
  contextCacheHitRate: number; // e.g., 0.64 (slightly lower hit rate, zero cross-context poisoning)
  ambiguousItemShare: number; // e.g., 0.018 (1.8% of menu items are contextual homonyms across countries/sections)
  modelArchitecture: 'foundation_llm' | 'decision_model_jev';
  promptCachingEnabled: boolean;
}

export interface VolumeSimulationResult {
  quarterlyItems: number;
  uncachedItemsContext: number;
  llmCallsWithoutCache: number;
  llmCallsWithContextCache: number;
  callsSavedByCache: number;
  estimatedCostWithoutCacheUsd: number;
  estimatedCostWithCacheUsd: number;
  poisonedRowsNaiveCache: number;
  poisonedRowsContextCache: number;
}

export function simulateQuarterlyEconomics(
  params: VolumeSimulationInput,
): VolumeSimulationResult {
  const quarterlyItems = Math.round(params.quarterlyItemsMillions * 1_000_000);
  const callsPerItem = 5; // 4 field classifiers + 1 tag judge
  const llmCallsWithoutCache = quarterlyItems * callsPerItem;
  const uncachedItemsContext = Math.round(quarterlyItems * (1 - params.contextCacheHitRate));
  const llmCallsWithContextCache = uncachedItemsContext * callsPerItem;
  const callsSavedByCache = llmCallsWithoutCache - llmCallsWithContextCache;

  // Illustrative per-1M-calls cost: general LLM (~$420 / 1M calls uncached, ~$230 with prompt caching)
  // vs typed decision model like TypeSafe AI's Jev (~$95 / 1M calls, ~$65 with caching)
  const costPerMillionCalls =
    params.modelArchitecture === 'foundation_llm'
      ? params.promptCachingEnabled
        ? 230
        : 420
      : params.promptCachingEnabled
        ? 65
        : 95;

  const estimatedCostWithoutCacheUsd = Math.round(
    (llmCallsWithoutCache / 1_000_000) * costPerMillionCalls,
  );
  const estimatedCostWithCacheUsd = Math.round(
    (llmCallsWithContextCache / 1_000_000) * costPerMillionCalls,
  );

  // Under naive exact-text cache, hits on ambiguous terms across different sections/countries get poisoned
  const poisonedRowsNaiveCache = Math.round(
    quarterlyItems * params.naiveCacheHitRate * params.ambiguousItemShare * 0.45,
  );

  return {
    quarterlyItems,
    uncachedItemsContext,
    llmCallsWithoutCache,
    llmCallsWithContextCache,
    callsSavedByCache,
    estimatedCostWithoutCacheUsd,
    estimatedCostWithCacheUsd,
    poisonedRowsNaiveCache,
    poisonedRowsContextCache: 0,
  };
}
