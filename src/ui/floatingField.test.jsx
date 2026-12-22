import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, afterEach } from "vitest";
import { FloatingField } from "./floatingField";

afterEach(() => {
  cleanup();
});

describe("FloatingField", () => {
  it("renders associated label and non-empty placeholder for CSS float detection", () => {
    render(<FloatingField id="f-name" name="name" label="VEHICLE NAME" />);
    const input = screen.getByLabelText("VEHICLE NAME");
    expect(input).toHaveAttribute("placeholder", " ");
    const label = screen.getByText("VEHICLE NAME");
    expect(label.className).not.toMatch(/labelFloated/);
  });

  it("floats label immediately when controlled value is non-empty", () => {
    render(
      <FloatingField
        id="f-email"
        name="email"
        type="email"
        label="Email"
        value="pilot@example.com"
        onChange={() => {}}
      />,
    );
    expect(screen.getByText("Email").className).toMatch(/labelFloated/);
  });

  it("always floats labels for date inputs and select elements", () => {
    render(
      <>
        <FloatingField id="f-date" name="date" type="date" label="DATE" />
        <FloatingField as="select" id="f-type" name="type" label="SERVICE TYPE">
          <option value="oil">OIL CHANGE</option>
        </FloatingField>
      </>,
    );
    expect(screen.getByText("DATE").className).toMatch(/labelFloated/);
    expect(screen.getByText("SERVICE TYPE").className).toMatch(/labelFloated/);
  });

  it("preserves datalist children after the label on input fields", () => {
    const { container } = render(
      <FloatingField id="f-station" name="gasStation" label="GAS STATION" list="stations">
        <datalist id="stations">
          <option value="Shell" />
        </datalist>
      </FloatingField>,
    );
    const input = screen.getByLabelText("GAS STATION");
    expect(input.nextElementSibling?.tagName).toBe("LABEL");
    expect(container.querySelector("datalist#stations")).toBeInTheDocument();
  });

  it("supports textarea and trailing action controls", () => {
    render(
      <>
        <FloatingField as="textarea" id="f-notes" name="notes" label="NOTES" placeholder="Hint" />
        <FloatingField
          id="f-pass"
          name="password"
          type="password"
          label="Password"
          hasTrailing
          trailing={<button type="button">Show</button>}
        />
      </>,
    );
    expect(screen.getByLabelText("NOTES").tagName).toBe("TEXTAREA");
    expect(screen.getByLabelText("NOTES")).toHaveAttribute("placeholder", "Hint");
    expect(screen.getByLabelText("Password").nextElementSibling?.tagName).toBe("LABEL");
    expect(screen.getByRole("button", { name: "Show" })).toBeInTheDocument();
  });
});
