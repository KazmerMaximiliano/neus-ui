<!-- neus-ui:start (managed by `npx neus-ui init`; edit outside these markers) -->
## Interface with neus-ui

The UI uses neus-ui on {{SYSTEM}}. The design contract is `neus.config.json`.

- neus-ui decides how the interface looks: system, brand, components,
  palette, type, spacing, theme. Other design guidance, such as the
  `frontend-design` skill, only adds criteria: it never sets a palette, a
  font, a token or the brand. The brand changes only when the user chooses
  one. How the code is written (files, names, types, tests) follows this
  project's code rules or its code-style skill.
- To design, build or restyle any screen, use the `neus-design` skill; to
  review or audit UI, use `neus-ui-audit` (Claude Code: `/neus-design`,
  `/neus-ui-audit`; Codex: `$neus-design`, `$neus-ui-audit`).
- After building a new public page, a new product or a multi-screen flow
  (neus-design's full mode), delegate a fresh-eyes review to the
  `neus-reviewer` subagent. For any other change, only when the user asks.
- Any UI change: `npx neus-ui context` and `npx neus-ui docs <Name>` before
  writing, `npx neus-ui lint` after (no P0).
- System and palette: `npx neus-ui init`. Shared look:
  `{{STYLES}}/neus.overrides.css`. Feature specs: `design/specs/`.
- Never edit `node_modules/neus-ui`, copy component source, or write the
  palette variables (`--color-primary*` and similar) by hand.
<!-- neus-ui:end -->
