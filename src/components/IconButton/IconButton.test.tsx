import { createRef } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Plus,Settings } from "lucide-react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../../providers/ThemeProvider";
import { IconButton } from "./IconButton";
import type { ComponentProps, SVGProps } from "react";
import { getIconButtonClasses } from "./IconButton.utils";

afterEach(() => {
  cleanup();
});

const renderIconButton = (
  props: Partial<ComponentProps<typeof IconButton>> = {},
) =>
  render(
    <ThemeProvider>
      <IconButton icon={Plus} label="Add item" {...props} />
    </ThemeProvider>,
  );

describe("IconButton", () => {
  describe("rendering", () => {
    it("renders button element", () => {
      renderIconButton();
      expect(screen.getByRole("button")).toBeInTheDocument();
    });

    it("renders with default props", () => {
      renderIconButton();
      const button = screen.getByRole("button");
      expect(button).toHaveAttribute("type", "button");
      expect(button).not.toBeDisabled();
    });

    it("renders with correct button type", () => {
      renderIconButton({ type: "submit" });
      expect(screen.getByRole("button")).toHaveAttribute("type", "submit");
    });

    it("renders icon inside button", () => {
      renderIconButton();
      const button = screen.getByRole("button");
      expect(button.querySelector("svg")).toBeInTheDocument();
    });

    it("renders an icon from another set with its class, style and aria-hidden", () => {
      // The shape of an @fluentui/react-icons icon: a plain function component of SVG props.
      const Paw = (props: SVGProps<SVGSVGElement>) => <svg data-icon="paw" {...props} />;
      render(<IconButton icon={Paw} label="Pets" iconClassName="mark" iconStyle={{ color: "red" }} />);
      const icon = screen.getByRole("button", { name: "Pets" }).querySelector("[data-icon=paw]");
      expect(icon).toHaveClass("icon-button-icon", "mark");
      expect(icon).toHaveAttribute("aria-hidden", "true");
      expect(icon).toHaveStyle({ color: "rgb(255, 0, 0)" });
    });
  });

  describe("disabled state", () => {
    it("is disabled when disabled prop is true", () => {
      renderIconButton({ disabled: true });
      expect(screen.getByRole("button")).toBeDisabled();
    });

    it("is disabled when loading prop is true", () => {
      renderIconButton({ loading: true });
      expect(screen.getByRole("button")).toBeDisabled();
    });
  });

  describe("loading state", () => {
    it("shows loader when loading is true", () => {
      renderIconButton({ loading: true });
      const button = screen.getByRole("button");
      expect(button.querySelector("svg")).not.toBeInTheDocument();
    });

    it("shows icon when loading is false", () => {
      renderIconButton({ loading: false });
      const button = screen.getByRole("button");
      expect(button.querySelector("svg")).toBeInTheDocument();
    });
  });

  describe("click handling", () => {
    it("calls onClick when clicked", async () => {
      const user = userEvent.setup();
      const onClick = vi.fn();
      renderIconButton({ onClick });
      await user.click(screen.getByRole("button"));
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("does not call onClick when disabled", async () => {
      const user = userEvent.setup();
      const onClick = vi.fn();
      renderIconButton({ onClick, disabled: true });
      await user.click(screen.getByRole("button"));
      expect(onClick).not.toHaveBeenCalled();
    });

    it("does not call onClick when loading", async () => {
      const user = userEvent.setup();
      const onClick = vi.fn();
      renderIconButton({ onClick, loading: true });
      await user.click(screen.getByRole("button"));
      expect(onClick).not.toHaveBeenCalled();
    });

    it("works without onClick handler", async () => {
      const user = userEvent.setup();
      renderIconButton();
      await expect(user.click(screen.getByRole("button"))).resolves.not.toThrow();
    });
  });

  describe("variants", () => {
    it.each(["solid", "outlined", "text"] as const)(
      "renders %s variant correctly",
      (variant) => {
        renderIconButton({ variant });
        const button = screen.getByRole("button");
        expect(button).toHaveClass(
          `icon-button--${variant}`,
          "icon-button--primary",
        );
      },
    );
  });

  describe("colors", () => {
    it.each(["primary", "success", "error", "info"] as const)(
      "renders %s color correctly",
      (color) => {
        renderIconButton({ color });
        const button = screen.getByRole("button");
        expect(button).toHaveClass(
          "icon-button--solid",
          `icon-button--${color}`,
        );
      },
    );
  });

  describe("sizes", () => {
    it.each(["small", "medium", "large"] as const)(
      "renders %s size correctly",
      (size) => {
        renderIconButton({ size });
        const button = screen.getByRole("button");
        expect(button).toHaveClass(`icon-button--${size}`);
      },
    );
  });
});

describe("IconButton accessibility and customization", () => {
  it("names the action through label and hides the decorative icon", () => {
    renderIconButton();
    const button = screen.getByRole("button", { name: "Add item" });
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(button.querySelector("svg")).toHaveClass("icon-button-icon");
  });

  it("keeps its name and exposes busy state while loading", () => {
    renderIconButton({ loading: true });
    const button = screen.getByRole("button", { name: "Add item" });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button.querySelector(".icon-button-loader")).toBeInTheDocument();
  });

  it("applies each style object to its own part", () => {
    const { rerender } = renderIconButton({
      buttonStyle: { borderRadius: 3 },
      iconStyle: { strokeWidth: 3 },
    });
    const button = screen.getByRole("button");
    expect(button).toHaveStyle({ borderRadius: "3px" });
    expect(button.querySelector("svg")).toHaveStyle({ strokeWidth: "3" });
    rerender(
      <ThemeProvider>
        <IconButton
          icon={Plus}
          label="Add item"
          loading
          loaderStyle={{ gap: 5 }}
        />
      </ThemeProvider>,
    );
    expect(button.querySelector(".icon-button-loader")).toHaveStyle({
      gap: "5px",
    });
  });

  it("passes the click event to onClick", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderIconButton({ onClick });
    await user.click(screen.getByRole("button"));
    expect(onClick.mock.calls[0][0]).toHaveProperty("type", "click");
  });

  it("builds variant, color and size classes", () => {
    expect(getIconButtonClasses("text", "error", "large")).toBe(
      "icon-button icon-button--text icon-button--error icon-button--large",
    );
  });
});

describe("IconButton native attributes", () => {
  it("forwards native attributes and the ref to the button, keeping the label as its name", () => {
    const ref = createRef<HTMLButtonElement>();
    render(<IconButton ref={ref} icon={Settings} label="Settings" aria-haspopup="dialog" aria-expanded data-testid="settings" />);
    const button = screen.getByRole("button", { name: "Settings" });

    expect(ref.current).toBe(button);
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(button).toHaveAttribute("data-testid", "settings");
  });

  it("keeps the label as its name over a caller's aria-label", () => {
    render(<IconButton icon={Settings} label="Settings" {...{ "aria-label": "Other" }} />);
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
  });
});

describe("IconButton part customization", () => {
  it.each([
    {
      cls: "className",
      sty: "buttonStyle",
      base: "icon-button",
      phase: "default",
    },
    {
      cls: "loaderClassName",
      sty: "loaderStyle",
      base: "icon-button-loader",
      phase: "loading",
    },
    {
      cls: "iconClassName",
      sty: "iconStyle",
      base: "icon-button-icon",
      phase: "default",
    },
  ])(
    "applies and removes $cls / $sty ($phase) while preserving base classes",
    async ({ cls, sty, base, phase }) => {
      const overrides = {
        [cls]: "consumer-part",
        [sty]: { outlineOffset: "7px" },
      };
      const view = render(
        <ThemeProvider scope="local">
          <IconButton
            icon={Settings}
            label="Settings"
            loading={phase === "loading"}
            {...overrides}
          />
        </ThemeProvider>,
      );
      const targets = view.container.querySelectorAll(".consumer-part");
      expect(targets.length).toBeGreaterThan(0);
      for (const target of targets) {
        expect(target).toHaveClass(base);
        expect(target).toHaveStyle({ outlineOffset: "7px" });
      }
      view.rerender(
        <ThemeProvider scope="local">
          <IconButton
            icon={Settings}
            label="Settings"
            loading={phase === "loading"}
          />
        </ThemeProvider>,
      );
      expect(view.container.querySelector(".consumer-part")).toBeNull();
      for (const target of view.container.querySelectorAll("." + base)) {
        expect((target as HTMLElement).style.outlineOffset).not.toBe("7px");
      }
    },
  );
});
