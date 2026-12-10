# Examples

[Documentation](../README.md) · [Design with AI](../getting-started/ai-design.md)

Two briefs from the [design evaluation](../../eval/README.md), each built with the `neus-design`
skill and with Claude Design, side by side.

## How it was tested

Every version, in neus-ui and in Claude Design, was generated with Claude Opus 5.5 at high effort.

**neus-design.** Each brief ran in a new Vite + React project with neus-ui installed from this
repository and `npx neus-ui init` set to the built-in Neus system. Claude Code started with only
the project's settings, so no personal skills or plugins took part:

```bash
claude --setting-sources project,local
```

The prompt was `/neus-design` followed by the brief, word for word. Every question the skill
asked was answered with its recommended option, and no fact the brief lacked was invented. The
pictures were placeholders previewed with Pixabay photos while the page was designed. Nobody
stepped in until the skill delivered. On its own, the skill:

- searched the web for references;
- chose a lead reference;
- built a new brand from it;
- wrote the page with neus components;
- checked the page with `npx neus-ui lint`, `npx neus-ui shot` and the `neus-reviewer` subagent.

**Claude Design.** Each brief went to a new Claude Design project, and the page it exported was
opened in Chrome.

Both pages are full-page screenshots at 1440 px wide: the neus page from `npx neus-ui shot`, and
the Claude Design export from the same Chrome at the same width.

## Veterinaria Los Aromos

```text
A page for 'Veterinaria Los Aromos', a neighborhood veterinary clinic in Rosario, at Bv. Oroño 1450. It is open Monday to Friday from 9 am to 8 pm and Saturdays from 9 am to 1 pm, with an emergency phone line.
It must include a hero with a CTA to book an appointment, the services (check-ups, vaccination, minor surgery and grooming), the team of three veterinarians, client reviews, the location with the opening hours and a form to book an appointment with name, phone, pet, reason and preferred date.
```

![Veterinaria Los Aromos: Claude Design on the left, neus-design on the right](./vet-clinic-page.jpg)

## AuraFlow

```text
A minimalist, modern landing page for a startup called 'AuraFlow', an AI meditation app aimed at stressed young professionals.
It must include a Hero section with a main call to action (CTA), three key features with icons, user testimonials and a simple signup form.
```

![AuraFlow: Claude Design on the left, neus-design on the right](./auraflow-landing.jpg)
