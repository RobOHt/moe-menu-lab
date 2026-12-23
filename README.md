# MenuLab — Multilingual Menu Taxonomy Auditor & Eval Workbench

**Live Demo:** [https://roboht.github.io/moe-menu-lab/](https://roboht.github.io/moe-menu-lab/)

An interactive client-side evaluation harness, hybrid retrieval inspector, and 186-node taxonomy structural auditor built directly on the food taxonomy (`#tx-data`) and five European restaurant menus published in Mixture of Experts & Datassential's December 15, 2026 engineering post ([Organizing the World's Restaurant Menus with AI](https://mixtureofexperts.ca/blog/datassential)).

## Live Screenshots (End-to-End UAT)

| Pipeline Playground (Cache Poisoning & Live Trace) | 186-Node Taxonomy Audit |
|---|---|
| ![Pipeline Playground](docs/uat/01-playground-collision.png) | ![Taxonomy Audit](docs/uat/02-taxonomy-audit.png) |

| 48-Case Eval Harness & Scale Simulator | Guarded Propagation & 2D Embedding Map |
|---|---|
| ![Eval Harness](docs/uat/03-eval-harness.png) | ![Guarded Ancestors](docs/uat/04-guarded-propagation.png) |

## What It Surfaces from `#tx-data` (186 Nodes, 7 Facets)

Auditing all 186 nodes of the published taxonomy tree (`0` orphans, `0` cross-facet parent links, max depth `3`) highlights six concrete ancestor-propagation edge cases under unconditional tree climbing ("for each tag it keeps, add every tag above it in the tree"):

1. **`Iced & Frozen Coffee` → `Hot Drinks`** — tags every iced latte, cold brew, or frappé as `Hot Drinks` (whereas `Iced Tea` sits under `Soft Drinks`).
2. **`Mocktails` → `Cocktails`** — tags zero-proof mocktails as alcoholic `Cocktails` (`0.216` parent-child 2D embedding distance, 4th widest in the taxonomy).
3. **`Non-Alcoholic Beer` → `Beer` → `Beer & Cider`** — mixes 0.0% beers into alcoholic beer penetration.
4. **`Non-Alcoholic Spirits` → `Spirits & Liqueurs`** — mixes zero-proof botanical serves into liquor counts.
5. **`Stir-Fry` → `Meat Dishes`** — tags a Vegan Tofu & Broccoli Stir-Fry as `Meat Dishes` alongside `Vegan` (`0.410` parent-child 2D distance, 3rd widest).
6. **`Pie` → `Desserts`** — the only `Pie` node sits under `Desserts`; on UK pub classics such as `Steak & Ale Pie` (from *The Red Lion* menu in the post), matching `Pie` leaks `Desserts` into savory mains unless routed to `Savoury Bakes & Casseroles`.

It also demonstrates why scoping the classification cache key to `(country, normalized_section, item_text, rulebook_hash)` rather than raw `item_text` eliminates cross-context collisions on the post's own homonyms (`Margarita` under Pizzas vs. Cocktails, UK vs. US `Chips`, French vs. US `Entrée`, US vs. Canadian `Caesar`, `Affogato`).

## Features

- **1. Pipeline Playground:** Test any of the five European menus (*Gasthaus zum Löwen*, *Bar La Esquina*, *The Red Lion*, *Le Petit Bouchon*, *Pizzeria da Gennaro*), contextual homonyms, ancestor-trap items, or custom multilingual items through all five stages (Cache Lookup → 4-Field Classifier + SME Rulebook → Hybrid BM25 + Semantic Retrieval & Judge → Raw vs. Guarded Ancestor Propagation → Interactive 186-Node 2D Embedding Map using the exact `#tx-data` coordinates).
- **2. 186-Node Taxonomy Audit:** Automated structural report over all 186 nodes, parent-child 2D embedding distance outliers (`Filled Pasta → Pasta: 0.489`), sibling asymmetries, blog semantic cluster verification, and a searchable 186-node explorer with one-click replay into the Playground.
- **3. 48-Case Golden Eval Harness, Live SME Rulebook Editor & 40M-Item Scale Simulator:** Deterministic benchmark across 5 suites showing Baseline (`26/48`, `54.2%`) vs. Guarded Hybrid + SME (`48/48`, `100.0%`), live ablation switches, custom SME rule authoring with rulebook version hashing (`rb_xxxxxxxx`) and `SKILL.md` / JSON export, plus a quarterly 40M-item volume & cache collision economics simulator.

## Scope & Honest Limitations

This is an independent client-side evaluation workbench. It runs deterministic in-browser BM25 + 18-dimensional culinary concept scoring and rulebook verification rather than live Cohere embeddings, OpenSearch k-NN, or AWS Glue/Fargate LLM inference at 40M items/quarter. Cost figures in the scale simulator are directional illustrations, not Datassential production billing numbers.

## Development & Testing

```bash
npm install
npm test        # 10 Vitest suites verifying 186-node integrity, cache isolation, 48 golden evals & ablations
npm run build   # TypeScript type-check + Vite production bundle
npm run dev     # Local dev server
```
