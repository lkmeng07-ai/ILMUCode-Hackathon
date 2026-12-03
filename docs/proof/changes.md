# changes.md — factual log, 1 line per fix

- 2026-12-03 fix: Cook Mode step text quantities (e.g. "90g", "8ml") are now rescaled to family/protein servings via scaleStepText in js/ui-cook.js.
- 2026-12-03 fix: .chip buttons inherited white button text on white card background; css/styles.css now sets color: var(--ink) on .chip.
- 2026-12-03 fix: .meal-actions / .cook-footer buttons now share equal flex width and uniform padding in css/styles.css for standardized tap targets.
- 2026-12-03 fix: plan/fridge container listeners in js/ui-plan.js and js/ui-fridge.js are now bound once (dataset guard) so view revisits no longer stack duplicate listeners.
